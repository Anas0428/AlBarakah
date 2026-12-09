import { NextRequest, NextResponse } from "next/server";
import type { SaveProductInput } from "@/services/catalogService";
import { requireAdmin } from "@/server/auth";
import { generateServerId, mutateDb, readDbSnapshot } from "@/server/db";
import { listStoreProducts } from "@/server/queries";
import { Product, ProductColor, ProductImage } from "@/types/domain";

export async function GET() {
  const auth = await requireAdmin("catalog:view");
  if (!auth.ok) return auth.response;

  const db = await readDbSnapshot();
  return NextResponse.json({
    products: listStoreProducts(db, false),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("catalog:write");
  if (!auth.ok) return auth.response;

  let input: SaveProductInput;
  try {
    input = (await req.json()) as SaveProductInput;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!input.name?.trim() || !input.sku?.trim() || !input.categoryId) {
    return NextResponse.json(
      { error: "Product name, SKU, and category are required." },
      { status: 400 }
    );
  }

  const stockMeters = Math.max(0, Number(input.stockMeters) || 0);
  const stockTotalMeters = Math.max(
    stockMeters,
    Number(input.stockTotalMeters) || stockMeters
  );
  const lowStockThresholdPercent = Math.min(
    100,
    Math.max(0, Number(input.lowStockThresholdPercent) || 0)
  );

  const now = new Date().toISOString();
  const normalizedImages: ProductImage[] = (input.images ?? []).map(
    (img, index) => ({
      ...img,
      id: img.id || generateServerId("img"),
      isPrimary: input.images.some((i) => i.isPrimary)
        ? img.isPrimary
        : index === 0,
    })
  );

  const normalizedColors: ProductColor[] = (input.colors ?? [])
    .map((c) => ({
      id: c.id || generateServerId("clr"),
      name: (c.name ?? "").trim(),
      hex: (c.hex ?? "").trim() || "#475569",
    }))
    .filter((c) => c.name.length > 0);

  try {
    const saved = await mutateDb((db) => {
      const productId = input.id || generateServerId("prod");
      const salePrice =
        input.salePrice && input.salePrice > 0 ? Number(input.salePrice) : undefined;

      const shared = {
        name: input.name.trim(),
        sku: input.sku.trim(),
        description: (input.description ?? "").trim(),
        categoryId: input.categoryId,
        collectionIds: input.collectionIds ?? [],
        basePrice: Number(input.basePrice),
        salePrice,
        status: input.status,
        visibility: input.visibility,
        isFeatured: Boolean(input.isFeatured),
        images: normalizedImages,
        colors: normalizedColors,
        waistcoatEnabled: Boolean(input.waistcoatEnabled),
        lowStockThresholdPercent,
        updatedAt: now,
      };

      if (input.id) {
        const idx = db.products.findIndex((p) => p.id === input.id);
        if (idx === -1) throw new Error("Product not found.");
        const existing = db.products[idx];
        db.products[idx] = {
          ...existing,
          ...shared,
          stockMeters,
          stockTotalMeters,
        };
      } else {
        const created: Product = {
          id: productId,
          ...shared,
          stockMeters,
          stockTotalMeters,
          createdAt: now,
        };
        db.products.unshift(created);
      }

      return listStoreProducts(db, false).find((p) => p.id === productId);
    });

    return NextResponse.json(
      { product: saved },
      { status: input.id ? 200 : 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save product." },
      { status: 400 }
    );
  }
}

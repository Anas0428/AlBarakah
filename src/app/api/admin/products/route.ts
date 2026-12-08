import { NextRequest, NextResponse } from "next/server";
import type { SaveProductInput } from "@/services/catalogService";
import { requireAdmin } from "@/server/auth";
import { generateServerId, mutateDb, readDbSnapshot } from "@/server/db";
import { listProductsWithVariants } from "@/server/queries";
import { Product, ProductImage, ProductVariant } from "@/types/domain";

export async function GET() {
  const auth = await requireAdmin("catalog:view");
  if (!auth.ok) return auth.response;

  const db = await readDbSnapshot();
  return NextResponse.json({
    products: listProductsWithVariants(db, false),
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
  if (!Array.isArray(input.variants) || input.variants.length === 0) {
    return NextResponse.json(
      { error: "At least one product variant is required." },
      { status: 400 }
    );
  }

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

  try {
    const saved = await mutateDb((db) => {
      const productId = input.id || generateServerId("prod");
      const salePrice =
        input.salePrice && input.salePrice > 0 ? Number(input.salePrice) : undefined;

      if (input.id) {
        const idx = db.products.findIndex((p) => p.id === input.id);
        if (idx === -1) throw new Error("Product not found.");
        db.products[idx] = {
          ...db.products[idx],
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
          updatedAt: now,
        };
      } else {
        const created: Product = {
          id: productId,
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
          createdAt: now,
          updatedAt: now,
        };
        db.products.unshift(created);
      }

      const incomingIds = new Set(
        input.variants.map((v) => v.id).filter(Boolean) as string[]
      );
      const referencedVariantIds = new Set(db.orderItems.map((i) => i.variantId));

      db.variants = db.variants.filter((v) => {
        if (v.productId !== productId) return true;
        if (incomingIds.has(v.id)) return true;
        return referencedVariantIds.has(v.id);
      });

      for (const v of input.variants) {
        const priceOverride =
          v.priceOverride && v.priceOverride > 0
            ? Number(v.priceOverride)
            : undefined;
        const nextVariant: ProductVariant = {
          id: v.id || generateServerId("var"),
          productId,
          sku: v.sku.trim(),
          size: v.size.trim(),
          color: v.color.trim(),
          colorHex: v.colorHex || "#475569",
          priceOverride,
          availableQuantity: Math.max(
            0,
            Math.floor(Number(v.availableQuantity) || 0)
          ),
          lowStockThreshold: Math.max(
            0,
            Math.floor(Number(v.lowStockThreshold) || 5)
          ),
        };
        const existingIdx = db.variants.findIndex((ev) => ev.id === nextVariant.id);
        if (existingIdx !== -1) {
          db.variants[existingIdx] = nextVariant;
        } else {
          db.variants.push(nextVariant);
        }
      }

      return listProductsWithVariants(db, false).find((p) => p.id === productId);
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

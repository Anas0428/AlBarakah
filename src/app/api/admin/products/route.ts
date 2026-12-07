import { NextRequest, NextResponse } from "next/server";
import type { SaveProductInput } from "@/services/catalogService";
import { requireAdmin } from "@/server/auth";
import { generateServerId, getDb } from "@/server/db";
import { listProductsWithVariantsFromDb } from "@/server/queries";
import { ProductImage } from "@/types/domain";

export async function GET() {
  const auth = await requireAdmin("catalog:view");
  if (!auth.ok) return auth.response;

  const db = getDb();
  return NextResponse.json({
    products: listProductsWithVariantsFromDb(db, false),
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

  const db = getDb();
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
    const savedId = db.transaction(() => {
      const productId = input.id || generateServerId("prod");
      const salePrice =
        input.salePrice && input.salePrice > 0 ? Number(input.salePrice) : null;

      if (input.id) {
        const exists = db
          .prepare("SELECT id FROM products WHERE id = ?")
          .get(input.id);
        if (!exists) throw new Error("Product not found.");

        db.prepare(
          `UPDATE products
           SET name = ?, sku = ?, description = ?, category_id = ?, collection_ids_json = ?,
               base_price = ?, sale_price = ?, status = ?, visibility = ?, is_featured = ?,
               images_json = ?, updated_at = ?
           WHERE id = ?`
        ).run(
          input.name.trim(),
          input.sku.trim(),
          (input.description ?? "").trim(),
          input.categoryId,
          JSON.stringify(input.collectionIds ?? []),
          Number(input.basePrice),
          salePrice,
          input.status,
          input.visibility,
          input.isFeatured ? 1 : 0,
          JSON.stringify(normalizedImages),
          now,
          productId
        );
      } else {
        db.prepare(
          `INSERT INTO products (id, name, sku, description, category_id, collection_ids_json, base_price, sale_price, status, visibility, is_featured, images_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          productId,
          input.name.trim(),
          input.sku.trim(),
          (input.description ?? "").trim(),
          input.categoryId,
          JSON.stringify(input.collectionIds ?? []),
          Number(input.basePrice),
          salePrice,
          input.status,
          input.visibility,
          input.isFeatured ? 1 : 0,
          JSON.stringify(normalizedImages),
          now,
          now
        );
      }

      // Reconcile variants while preserving IDs referenced by order_items / movements
      const existingVariants = db
        .prepare("SELECT id FROM product_variants WHERE product_id = ?")
        .all(productId) as Array<{ id: string }>;
      const existingIds = new Set(existingVariants.map((v) => v.id));
      const incomingIds = new Set(
        input.variants.map((v) => v.id).filter(Boolean) as string[]
      );

      for (const oldId of existingIds) {
        if (!incomingIds.has(oldId)) {
          const refCount = (
            db
              .prepare("SELECT COUNT(*) as c FROM order_items WHERE variant_id = ?")
              .get(oldId) as { c: number }
          ).c;
          if (refCount === 0) {
            db.prepare("DELETE FROM product_variants WHERE id = ?").run(oldId);
          }
        }
      }

      const updateVar = db.prepare(
        `UPDATE product_variants
         SET sku = ?, size = ?, color = ?, color_hex = ?, price_override = ?,
             available_quantity = ?, low_stock_threshold = ?
         WHERE id = ? AND product_id = ?`
      );
      const insertVar = db.prepare(
        `INSERT INTO product_variants (id, product_id, sku, size, color, color_hex, price_override, available_quantity, low_stock_threshold)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const v of input.variants) {
        const priceOverride =
          v.priceOverride && v.priceOverride > 0 ? Number(v.priceOverride) : null;
        const avail = Math.max(0, Math.floor(Number(v.availableQuantity) || 0));
        const thresh = Math.max(0, Math.floor(Number(v.lowStockThreshold) || 5));

        if (v.id && existingIds.has(v.id)) {
          updateVar.run(
            v.sku.trim(),
            v.size.trim(),
            v.color.trim(),
            v.colorHex || "#475569",
            priceOverride,
            avail,
            thresh,
            v.id,
            productId
          );
        } else {
          insertVar.run(
            v.id || generateServerId("var"),
            productId,
            v.sku.trim(),
            v.size.trim(),
            v.color.trim(),
            v.colorHex || "#475569",
            priceOverride,
            avail,
            thresh
          );
        }
      }

      return productId;
    })();

    const saved = listProductsWithVariantsFromDb(db, false).find(
      (p) => p.id === savedId
    );
    return NextResponse.json({ product: saved }, { status: input.id ? 200 : 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save product." },
      { status: 400 }
    );
  }
}

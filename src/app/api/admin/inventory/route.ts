import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import {
  mapCategoryRow,
  mapMovementRow,
  mapProductRow,
  mapVariantRow,
} from "@/server/queries";

export async function GET() {
  const auth = await requireAdmin("inventory:view");
  if (!auth.ok) return auth.response;

  const db = getDb();
  const products = (
    db.prepare("SELECT * FROM products").all() as Array<Record<string, unknown>>
  ).map(mapProductRow);
  const categories = (
    db
      .prepare("SELECT * FROM categories")
      .all() as Array<Record<string, unknown>>
  ).map(mapCategoryRow);
  const variants = (
    db
      .prepare("SELECT * FROM product_variants")
      .all() as Array<Record<string, unknown>>
  ).map(mapVariantRow);
  const movements = (
    db
      .prepare("SELECT * FROM inventory_movements ORDER BY timestamp DESC")
      .all() as Array<Record<string, unknown>>
  ).map(mapMovementRow);

  const prodMap = new Map(products.map((p) => [p.id, p]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const varMap = new Map(variants.map((v) => [v.id, v]));

  const variantInventory = variants
    .map((variant) => {
      const product = prodMap.get(variant.productId);
      const stockState =
        variant.availableQuantity <= 0
          ? "out_of_stock"
          : variant.availableQuantity <= variant.lowStockThreshold
            ? "low_stock"
            : "in_stock";

      return {
        ...variant,
        productName: product?.name ?? "Unknown Product",
        productStatus: product?.status ?? "draft",
        categoryName: product
          ? (catMap.get(product.categoryId) ?? "Uncategorized")
          : "Uncategorized",
        stockState,
      };
    })
    .sort((a, b) => a.availableQuantity - b.availableQuantity);

  const movementHistory = movements.map((mov) => {
    const variant = varMap.get(mov.variantId);
    const product = variant ? prodMap.get(variant.productId) : undefined;
    return {
      ...mov,
      variantSku: variant?.sku ?? "Deleted SKU",
      variantLabel: variant ? `${variant.size} / ${variant.color}` : "—",
      productName: product?.name ?? "Unknown Product",
    };
  });

  return NextResponse.json({
    variants: variantInventory,
    movements: movementHistory,
  });
}

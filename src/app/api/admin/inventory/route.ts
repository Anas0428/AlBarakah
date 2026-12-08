import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { readDbSnapshot } from "@/server/db";

export async function GET() {
  const auth = await requireAdmin("inventory:view");
  if (!auth.ok) return auth.response;

  const db = await readDbSnapshot();
  const prodMap = new Map(db.products.map((p) => [p.id, p]));
  const catMap = new Map(db.categories.map((c) => [c.id, c.name]));
  const varMap = new Map(db.variants.map((v) => [v.id, v]));

  const variants = db.variants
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

  const movements = [...db.inventoryMovements]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .map((mov) => {
      const variant = varMap.get(mov.variantId);
      const product = variant ? prodMap.get(variant.productId) : undefined;
      return {
        ...mov,
        variantSku: variant?.sku ?? "Deleted SKU",
        variantLabel: variant ? `${variant.size} / ${variant.color}` : "—",
        productName: product?.name ?? "Unknown Product",
      };
    });

  return NextResponse.json({ variants, movements });
}

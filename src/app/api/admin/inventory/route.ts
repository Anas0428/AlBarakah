import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { readDbSnapshot } from "@/server/db";
import { isProductLowStock, productLowStockThresholdMeters } from "@/server/queries";

export async function GET() {
  const auth = await requireAdmin("inventory:view");
  if (!auth.ok) return auth.response;

  const db = await readDbSnapshot();
  const catMap = new Map(db.categories.map((c) => [c.id, c.name]));

  const products = db.products
    .map((product) => {
      const thresholdMeters = productLowStockThresholdMeters(product);
      const stockState =
        product.stockMeters <= 0
          ? "out_of_stock"
          : isProductLowStock(product)
            ? "low_stock"
            : "in_stock";

      return {
        ...product,
        productName: product.name,
        productStatus: product.status,
        categoryName: catMap.get(product.categoryId) ?? "Uncategorized",
        stockState,
        thresholdMeters,
      };
    })
    .sort((a, b) => a.stockMeters - b.stockMeters);

  const prodMap = new Map(db.products.map((p) => [p.id, p]));
  const movements = [...db.inventoryMovements]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .map((mov) => {
      const product = prodMap.get(mov.productId);
      return {
        ...mov,
        productSku: product?.sku ?? "Deleted SKU",
        productName: product?.name ?? "Unknown Product",
      };
    });

  return NextResponse.json({ products, movements });
}

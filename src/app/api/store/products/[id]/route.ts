import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/server/db";
import {
  getStoreContentFromDb,
  listProductsWithVariantsFromDb,
} from "@/server/queries";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const published = listProductsWithVariantsFromDb(db, true);
  const product = published.find((p) => p.id === id) ?? null;
  const relatedProducts = product
    ? published
        .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
        .slice(0, 4)
    : [];

  return NextResponse.json({
    product,
    relatedProducts,
    storeContent: getStoreContentFromDb(db),
  });
}

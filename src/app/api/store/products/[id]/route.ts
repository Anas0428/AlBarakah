import { connection, NextRequest, NextResponse } from "next/server";
import { readDbSnapshot } from "@/server/db";
import { listProductsWithVariants } from "@/server/queries";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  const { id } = await context.params;
  const db = await readDbSnapshot();
  const published = listProductsWithVariants(db, true);
  const product = published.find((p) => p.id === id) ?? null;
  const relatedProducts = product
    ? published
        .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
        .slice(0, 4)
    : [];

  return NextResponse.json({
    product,
    relatedProducts,
    storeContent: db.storeContent,
  });
}

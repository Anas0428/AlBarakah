import { connection, NextResponse } from "next/server";
import { readDbSnapshot } from "@/server/db";
import { listStoreProducts } from "@/server/queries";

export async function GET() {
  await connection();
  const db = await readDbSnapshot();
  const products = listStoreProducts(db, true);
  const categories = [...db.categories].sort(
    (a, b) => a.displayOrder - b.displayOrder
  );
  return NextResponse.json({ products, categories });
}

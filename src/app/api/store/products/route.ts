import { connection, NextResponse } from "next/server";
import { getDb } from "@/server/db";
import {
  listProductsWithVariantsFromDb,
  mapCategoryRow,
} from "@/server/queries";

export async function GET() {
  await connection();
  const db = getDb();
  const products = listProductsWithVariantsFromDb(db, true);
  const catRows = db
    .prepare("SELECT * FROM categories ORDER BY display_order ASC")
    .all() as Array<Record<string, unknown>>;
  return NextResponse.json({
    products,
    categories: catRows.map(mapCategoryRow),
  });
}

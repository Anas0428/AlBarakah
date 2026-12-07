import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import {
  getStoreContentFromDb,
  listProductsWithVariantsFromDb,
  mapCategoryRow,
  mapPromotionRow,
} from "@/server/queries";

export async function GET() {
  const db = getDb();
  const published = listProductsWithVariantsFromDb(db, true);
  const catRows = db
    .prepare("SELECT * FROM categories ORDER BY display_order ASC")
    .all() as Array<Record<string, unknown>>;
  const allCats = catRows.map(mapCategoryRow);

  const today = new Date().toISOString().slice(0, 10);
  const promoRows = db
    .prepare(
      `SELECT * FROM promotions
       WHERE is_active = 1 AND valid_from <= ? AND valid_to >= ? AND usage_count < usage_limit`
    )
    .all(today, today) as Array<Record<string, unknown>>;

  const featuredProducts = published.filter((p) => p.isFeatured);
  const newArrivals = published.filter((p) =>
    p.collectionIds.includes("col-new-arrivals")
  );

  return NextResponse.json({
    featuredProducts:
      featuredProducts.length > 0 ? featuredProducts : published.slice(0, 4),
    newArrivals:
      newArrivals.length > 0 ? newArrivals : published.slice(0, 4),
    allPublishedProducts: published,
    categories: allCats.filter((c) => c.kind === "category"),
    collections: allCats.filter((c) => c.kind === "collection"),
    activePromotions: promoRows.map(mapPromotionRow),
    storeContent: getStoreContentFromDb(db),
  });
}

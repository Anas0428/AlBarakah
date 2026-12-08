import { connection, NextResponse } from "next/server";
import { readDbSnapshot } from "@/server/db";
import { listProductsWithVariants } from "@/server/queries";

export async function GET() {
  await connection();
  const db = await readDbSnapshot();
  const published = listProductsWithVariants(db, true);
  const allCats = [...db.categories].sort(
    (a, b) => a.displayOrder - b.displayOrder
  );

  const today = new Date().toISOString().slice(0, 10);
  const activePromotions = db.promotions.filter(
    (p) =>
      p.isActive &&
      p.validFrom <= today &&
      p.validTo >= today &&
      p.usageCount < p.usageLimit
  );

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
    activePromotions,
    storeContent: db.storeContent,
  });
}

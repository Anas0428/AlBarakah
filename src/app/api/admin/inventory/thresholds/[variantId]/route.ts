import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { mapVariantRow } from "@/server/queries";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ variantId: string }> }
) {
  const auth = await requireAdmin("inventory:thresholds");
  if (!auth.ok) return auth.response;

  const { variantId } = await context.params;
  let body: { threshold?: number };
  try {
    body = (await req.json()) as { threshold?: number };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const threshold = Math.max(0, Math.floor(Number(body.threshold)));
  if (!Number.isFinite(threshold)) {
    return NextResponse.json({ error: "Invalid threshold." }, { status: 400 });
  }

  const db = getDb();
  const exists = db
    .prepare("SELECT id FROM product_variants WHERE id = ?")
    .get(variantId);
  if (!exists) {
    return NextResponse.json(
      { error: "Product variant not found." },
      { status: 404 }
    );
  }

  db.prepare(
    "UPDATE product_variants SET low_stock_threshold = ? WHERE id = ?"
  ).run(threshold, variantId);

  const row = db
    .prepare("SELECT * FROM product_variants WHERE id = ?")
    .get(variantId) as Record<string, unknown>;
  return NextResponse.json({ variant: mapVariantRow(row) });
}

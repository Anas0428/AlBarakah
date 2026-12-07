import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { mapPromotionRow } from "@/server/queries";

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin("promotions:write");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM promotions WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  if (!row) {
    return NextResponse.json({ error: "Promotion not found." }, { status: 404 });
  }

  const nextActive = row.is_active ? 0 : 1;
  db.prepare("UPDATE promotions SET is_active = ? WHERE id = ?").run(
    nextActive,
    id
  );
  const updated = db
    .prepare("SELECT * FROM promotions WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return NextResponse.json({ promotion: mapPromotionRow(updated) });
}

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { mapProductRow } from "@/server/queries";
import { ProductStatus } from "@/types/domain";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin("catalog:publish_archive");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: { status?: ProductStatus };
  try {
    body = (await req.json()) as { status?: ProductStatus };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!body.status || !["draft", "published", "archived"].includes(body.status)) {
    return NextResponse.json({ error: "Invalid product status." }, { status: 400 });
  }

  const db = getDb();
  const exists = db.prepare("SELECT id FROM products WHERE id = ?").get(id);
  if (!exists) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  const visibility = body.status === "published" ? "visible" : "hidden";
  const now = new Date().toISOString();

  db.prepare(
    "UPDATE products SET status = ?, visibility = ?, updated_at = ? WHERE id = ?"
  ).run(body.status, visibility, now, id);

  const row = db
    .prepare("SELECT * FROM products WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return NextResponse.json({ product: mapProductRow(row) });
}

import { NextRequest, NextResponse } from "next/server";
import type { SaveCategoryInput } from "@/services/catalogService";
import { requireAdmin } from "@/server/auth";
import { generateServerId, getDb } from "@/server/db";
import { mapCategoryRow } from "@/server/queries";

export async function GET() {
  const auth = await requireAdmin("catalog:view");
  if (!auth.ok) return auth.response;

  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM categories ORDER BY display_order ASC")
    .all() as Array<Record<string, unknown>>;
  return NextResponse.json({ categories: rows.map(mapCategoryRow) });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("catalog:write");
  if (!auth.ok) return auth.response;

  let input: SaveCategoryInput;
  try {
    input = (await req.json()) as SaveCategoryInput;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!input.name?.trim()) {
    return NextResponse.json(
      { error: "Category name is required." },
      { status: 400 }
    );
  }

  const slug =
    input.slug?.trim() ||
    input.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  const db = getDb();

  try {
    if (input.id) {
      const exists = db
        .prepare("SELECT id FROM categories WHERE id = ?")
        .get(input.id);
      if (!exists) {
        return NextResponse.json(
          { error: "Category not found." },
          { status: 404 }
        );
      }

      db.prepare(
        `UPDATE categories
         SET name = ?, slug = ?, description = ?, display_order = ?, kind = ?
         WHERE id = ?`
      ).run(
        input.name.trim(),
        slug,
        (input.description ?? "").trim(),
        Number(input.displayOrder) || 1,
        input.kind,
        input.id
      );

      const row = db
        .prepare("SELECT * FROM categories WHERE id = ?")
        .get(input.id) as Record<string, unknown>;
      return NextResponse.json({ category: mapCategoryRow(row) });
    }

    const newId = generateServerId(input.kind === "collection" ? "col" : "cat");
    db.prepare(
      `INSERT INTO categories (id, name, slug, description, display_order, kind)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      newId,
      input.name.trim(),
      slug,
      (input.description ?? "").trim(),
      Number(input.displayOrder) || 1,
      input.kind
    );

    const row = db
      .prepare("SELECT * FROM categories WHERE id = ?")
      .get(newId) as Record<string, unknown>;
    return NextResponse.json({ category: mapCategoryRow(row) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to save category.",
      },
      { status: 400 }
    );
  }
}

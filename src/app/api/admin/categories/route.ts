import { NextRequest, NextResponse } from "next/server";
import type { SaveCategoryInput } from "@/services/catalogService";
import { requireAdmin } from "@/server/auth";
import { generateServerId, mutateDb, readDbSnapshot } from "@/server/db";
import { Category } from "@/types/domain";

export async function GET() {
  const auth = await requireAdmin("catalog:view");
  if (!auth.ok) return auth.response;

  const db = await readDbSnapshot();
  const categories = [...db.categories].sort(
    (a, b) => a.displayOrder - b.displayOrder
  );
  return NextResponse.json({ categories });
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

  try {
    const category = await mutateDb((db) => {
      if (input.id) {
        const idx = db.categories.findIndex((c) => c.id === input.id);
        if (idx === -1) throw new Error("Category not found.");
        db.categories[idx] = {
          ...db.categories[idx],
          name: input.name.trim(),
          slug,
          description: (input.description ?? "").trim(),
          displayOrder: Number(input.displayOrder) || 1,
          kind: input.kind,
          seasons: Array.isArray(input.seasons)
            ? input.seasons.map((s) => String(s).trim()).filter(Boolean)
            : [],
        };
        return db.categories[idx];
      }

      const created: Category = {
        id: generateServerId(input.kind === "collection" ? "col" : "cat"),
        name: input.name.trim(),
        slug,
        description: (input.description ?? "").trim(),
        displayOrder: Number(input.displayOrder) || 1,
        kind: input.kind,
        seasons: Array.isArray(input.seasons)
          ? input.seasons.map((s) => String(s).trim()).filter(Boolean)
          : [],
      };
      db.categories.push(created);
      return created;
    });

    return NextResponse.json({ category }, { status: input.id ? 200 : 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to save category.",
      },
      { status: 400 }
    );
  }
}

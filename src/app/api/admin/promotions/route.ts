import { NextRequest, NextResponse } from "next/server";
import type { SavePromotionInput } from "@/services/promotionService";
import { requireAdmin } from "@/server/auth";
import { generateServerId, getDb } from "@/server/db";
import { mapPromotionRow } from "@/server/queries";

export async function GET() {
  const auth = await requireAdmin("promotions:view");
  if (!auth.ok) return auth.response;

  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM promotions ORDER BY valid_to DESC")
    .all() as Array<Record<string, unknown>>;
  return NextResponse.json({ promotions: rows.map(mapPromotionRow) });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("promotions:write");
  if (!auth.ok) return auth.response;

  let input: SavePromotionInput;
  try {
    input = (await req.json()) as SavePromotionInput;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const code = input.code?.trim().toUpperCase() ?? "";
  if (!code) {
    return NextResponse.json(
      { error: "Discount code is required." },
      { status: 400 }
    );
  }

  const db = getDb();
  const minOrder =
    input.minOrderAmount && input.minOrderAmount > 0
      ? Number(input.minOrderAmount)
      : null;

  try {
    if (input.id) {
      const exists = db
        .prepare("SELECT id FROM promotions WHERE id = ?")
        .get(input.id);
      if (!exists) {
        return NextResponse.json(
          { error: "Promotion not found." },
          { status: 404 }
        );
      }

      db.prepare(
        `UPDATE promotions
         SET code = ?, description = ?, discount_type = ?, discount_value = ?,
             min_order_amount = ?, valid_from = ?, valid_to = ?, usage_limit = ?, is_active = ?
         WHERE id = ?`
      ).run(
        code,
        (input.description ?? "").trim(),
        input.discountType,
        Number(input.discountValue),
        minOrder,
        input.validFrom,
        input.validTo,
        Math.max(1, Math.floor(Number(input.usageLimit) || 1)),
        input.isActive ? 1 : 0,
        input.id
      );

      const row = db
        .prepare("SELECT * FROM promotions WHERE id = ?")
        .get(input.id) as Record<string, unknown>;
      return NextResponse.json({ promotion: mapPromotionRow(row) });
    }

    const dup = db
      .prepare("SELECT id FROM promotions WHERE upper(code) = ?")
      .get(code);
    if (dup) {
      return NextResponse.json(
        { error: `Promotion code "${code}" already exists.` },
        { status: 409 }
      );
    }

    const newId = generateServerId("promo");
    db.prepare(
      `INSERT INTO promotions (id, code, description, discount_type, discount_value, min_order_amount, valid_from, valid_to, usage_limit, usage_count, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      newId,
      code,
      (input.description ?? "").trim(),
      input.discountType,
      Number(input.discountValue),
      minOrder,
      input.validFrom,
      input.validTo,
      Math.max(1, Math.floor(Number(input.usageLimit) || 1)),
      input.isActive ? 1 : 0
    );

    const row = db
      .prepare("SELECT * FROM promotions WHERE id = ?")
      .get(newId) as Record<string, unknown>;
    return NextResponse.json({ promotion: mapPromotionRow(row) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save promotion.",
      },
      { status: 400 }
    );
  }
}

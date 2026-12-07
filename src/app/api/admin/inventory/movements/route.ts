import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { generateServerId, getDb } from "@/server/db";
import { mapMovementRow, mapVariantRow } from "@/server/queries";
import { InventoryMovementReason } from "@/types/domain";

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("inventory:adjust");
  if (!auth.ok) return auth.response;

  let body: {
    variantId?: string;
    quantityChange?: number;
    reason?: InventoryMovementReason;
    note?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const variantId = body.variantId ?? "";
  const quantityChange = Math.trunc(Number(body.quantityChange));
  const reason = body.reason;

  if (!variantId || !Number.isFinite(quantityChange) || quantityChange === 0 || !reason) {
    return NextResponse.json(
      { error: "Variant, non-zero quantity change, and reason are required." },
      { status: 400 }
    );
  }

  const db = getDb();
  try {
    const movement = db.transaction(() => {
      const varRow = db
        .prepare("SELECT * FROM product_variants WHERE id = ?")
        .get(variantId) as Record<string, unknown> | undefined;
      if (!varRow) throw new Error("Product variant not found.");

      const variant = mapVariantRow(varRow);
      const nextQty = variant.availableQuantity + quantityChange;
      if (nextQty < 0) {
        throw new Error(
          `Insufficient stock for ${variant.sku}. Available: ${variant.availableQuantity}.`
        );
      }

      db.prepare(
        "UPDATE product_variants SET available_quantity = ? WHERE id = ?"
      ).run(nextQty, variant.id);

      const movId = generateServerId("mov");
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO inventory_movements (id, variant_id, quantity_change, reason, actor_id, actor_name, note, timestamp)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        movId,
        variant.id,
        quantityChange,
        reason,
        auth.user.id,
        auth.user.name,
        body.note?.trim() || null,
        now
      );

      const row = db
        .prepare("SELECT * FROM inventory_movements WHERE id = ?")
        .get(movId) as Record<string, unknown>;
      return mapMovementRow(row);
    })();

    return NextResponse.json({ movement }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to record movement.",
      },
      { status: 400 }
    );
  }
}

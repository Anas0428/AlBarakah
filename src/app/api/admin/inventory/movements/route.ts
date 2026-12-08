import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { generateServerId, mutateDb } from "@/server/db";
import { InventoryMovement, InventoryMovementReason } from "@/types/domain";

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

  try {
    const movement = await mutateDb((db) => {
      const vIdx = db.variants.findIndex((v) => v.id === variantId);
      if (vIdx === -1) throw new Error("Product variant not found.");

      const variant = db.variants[vIdx];
      const nextQty = variant.availableQuantity + quantityChange;
      if (nextQty < 0) {
        throw new Error(
          `Insufficient stock for ${variant.sku}. Available: ${variant.availableQuantity}.`
        );
      }

      db.variants[vIdx] = { ...variant, availableQuantity: nextQty };

      const created: InventoryMovement = {
        id: generateServerId("mov"),
        variantId: variant.id,
        quantityChange,
        reason,
        actorId: auth.user.id,
        actorName: auth.user.name,
        note: body.note?.trim() || undefined,
        timestamp: new Date().toISOString(),
      };
      db.inventoryMovements.unshift(created);
      return created;
    });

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

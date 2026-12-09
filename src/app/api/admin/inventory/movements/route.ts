import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { generateServerId, mutateDb } from "@/server/db";
import { InventoryMovement, InventoryMovementReason } from "@/types/domain";

const MANUAL_REASONS: InventoryMovementReason[] = [
  "Stock Received",
  "Manual Adjustment",
  "Damaged",
];

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("inventory:adjust");
  if (!auth.ok) return auth.response;

  let body: {
    productId?: string;
    quantityChange?: number;
    reason?: InventoryMovementReason;
    note?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const productId = body.productId ?? "";
  const quantityChange = Number(body.quantityChange);
  const reason = body.reason;

  if (
    !productId ||
    !Number.isFinite(quantityChange) ||
    quantityChange === 0 ||
    !reason ||
    !MANUAL_REASONS.includes(reason)
  ) {
    return NextResponse.json(
      { error: "Product, non-zero meter change, and a valid reason are required." },
      { status: 400 }
    );
  }

  try {
    const movement = await mutateDb((db) => {
      const pIdx = db.products.findIndex((p) => p.id === productId);
      if (pIdx === -1) throw new Error("Product not found.");

      const product = db.products[pIdx];
      const nextMeters = product.stockMeters + quantityChange;
      if (nextMeters < 0) {
        throw new Error(
          `Insufficient stock for ${product.sku}. Available: ${product.stockMeters}m.`
        );
      }

      // "Stock Received" grows the meter capacity base used for the
      // percentage low-stock threshold; other reasons only move stock.
      const nextTotal =
        reason === "Stock Received"
          ? product.stockTotalMeters + Math.max(0, quantityChange)
          : product.stockTotalMeters;

      db.products[pIdx] = {
        ...product,
        stockMeters: nextMeters,
        stockTotalMeters: nextTotal,
      };

      const created: InventoryMovement = {
        id: generateServerId("mov"),
        productId: product.id,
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

import { NextRequest, NextResponse } from "next/server";
import { hasPermission } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { mutateDb, readDbSnapshot } from "@/server/db";
import { buildOrderDetail } from "@/server/queries";
import { PaymentMethod, PaymentStatus } from "@/types/domain";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(["orders:view_all", "orders:view_assigned"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = await readDbSnapshot();
  const found = db.orders.find((o) => o.id === id);
  if (!found) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const canViewAll = hasPermission(auth.user.role, "orders:view_all");
  if (!canViewAll && found.assignedStaffId !== auth.user.id) {
    return NextResponse.json(
      { error: "You do not have permission to view this order." },
      { status: 403 }
    );
  }

  const canViewFullCustomer = hasPermission(
    auth.user.role,
    "customers:view_full"
  );
  return NextResponse.json({
    order: buildOrderDetail(db, found, canViewFullCustomer),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin("orders:update_status");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: {
    paymentMethod?: PaymentMethod;
    paymentStatus?: PaymentStatus;
    deliveryFee?: number;
    trackingReference?: string;
    assignedStaffId?: string;
    internalNotes?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const canViewAll = hasPermission(auth.user.role, "orders:view_all");
  const canViewFullCustomer = hasPermission(
    auth.user.role,
    "customers:view_full"
  );

  try {
    const order = await mutateDb((db) => {
      const idx = db.orders.findIndex((o) => o.id === id);
      if (idx === -1) throw new Error("Order not found.");
      const existing = db.orders[idx];

      if (!canViewAll && existing.assignedStaffId !== auth.user.id) {
        throw new Error("You can only update orders assigned to you.");
      }

      const deliveryFee = Math.max(0, Number(body.deliveryFee) || 0);
      const totalAmount = Math.max(
        0,
        existing.subtotal - existing.discountAmount + deliveryFee
      );

      db.orders[idx] = {
        ...existing,
        paymentMethod: body.paymentMethod ?? existing.paymentMethod,
        paymentStatus: body.paymentStatus ?? existing.paymentStatus,
        deliveryFee,
        totalAmount,
        trackingReference: body.trackingReference?.trim() || undefined,
        assignedStaffId: body.assignedStaffId || existing.assignedStaffId,
        internalNotes: body.internalNotes ?? existing.internalNotes,
        updatedAt: new Date().toISOString(),
      };

      return buildOrderDetail(db, db.orders[idx], canViewFullCustomer);
    });

    return NextResponse.json({ order });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update order.";
    const status = msg.includes("permission") || msg.includes("assigned")
      ? 403
      : msg.includes("not found")
        ? 404
        : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { hasPermission } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { generateServerId, mutateDb } from "@/server/db";
import { buildOrderDetail } from "@/server/queries";
import { OrderStatus, PaymentStatus } from "@/types/domain";

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  New: ["Pending Confirmation", "Confirmed", "Cancelled"],
  "Pending Confirmation": ["Confirmed", "Cancelled"],
  Confirmed: ["Processing", "Cancelled"],
  Processing: ["Dispatched", "Cancelled"],
  Dispatched: ["Delivered", "Returned"],
  Delivered: ["Returned"],
  Cancelled: [],
  Returned: [],
};

const STOCK_RESTORED_STATUSES: OrderStatus[] = ["Cancelled", "Returned"];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin("orders:update_status");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: {
    nextStatus?: OrderStatus;
    note?: string;
    cancellationOrReturnReason?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const nextStatus = body.nextStatus;
  if (!nextStatus) {
    return NextResponse.json(
      { error: "nextStatus is required." },
      { status: 400 }
    );
  }

  // Order approval (confirming a New/Pending order) is Super Admin only.
  // Managers may perform other status transitions but cannot approve.
  if (
    nextStatus === "Confirmed" &&
    !hasPermission(auth.user.role, "orders:approve")
  ) {
    return NextResponse.json(
      {
        error:
          "Only a Super Admin can approve (confirm) orders. Managers cannot approve orders.",
      },
      { status: 403 }
    );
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

      const current = db.orders[idx];
      if (!canViewAll && current.assignedStaffId !== auth.user.id) {
        throw new Error("You can only update orders assigned to you.");
      }

      const allowed = ALLOWED_TRANSITIONS[current.status] ?? [];
      if (!allowed.includes(nextStatus)) {
        throw new Error(
          `Cannot move order from ${current.status} to ${nextStatus}.`
        );
      }

      if (
        (nextStatus === "Cancelled" || nextStatus === "Returned") &&
        !body.cancellationOrReturnReason?.trim()
      ) {
        throw new Error(
          `Please record a reason before marking an order as ${nextStatus}.`
        );
      }

      const items = db.orderItems.filter((i) => i.orderId === current.id);
      const now = new Date().toISOString();

      // Fabric meters were deducted when the order was placed. Restore them
      // when the order is cancelled or returned.
      if (STOCK_RESTORED_STATUSES.includes(nextStatus)) {
        const restoredByProduct = new Map<string, number>();
        for (const item of items) {
          restoredByProduct.set(
            item.productId,
            (restoredByProduct.get(item.productId) ?? 0) + item.meters
          );
        }
        for (const [productId, meters] of restoredByProduct) {
          if (meters <= 0) continue;
          const pIdx = db.products.findIndex((p) => p.id === productId);
          if (pIdx === -1) continue;
          const product = db.products[pIdx];
          db.products[pIdx] = {
            ...product,
            stockMeters: product.stockMeters + meters,
          };
          db.inventoryMovements.unshift({
            id: generateServerId("mov"),
            productId: product.id,
            quantityChange: meters,
            reason: nextStatus === "Returned" ? "Return" : "Order Cancelled",
            actorId: auth.user.id,
            actorName: auth.user.name,
            note: `${current.orderNumber} ${nextStatus.toLowerCase()}`,
            timestamp: now,
          });
        }
      }

      const nextPaymentStatus: PaymentStatus =
        nextStatus === "Returned" && current.paymentStatus === "Collected"
          ? "Refunded"
          : current.paymentStatus;

      db.orders[idx] = {
        ...current,
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        cancellationOrReturnReason:
          body.cancellationOrReturnReason?.trim() ||
          current.cancellationOrReturnReason,
        statusHistory: [
          ...current.statusHistory,
          {
            id: generateServerId("sh"),
            fromStatus: current.status,
            toStatus: nextStatus,
            actorId: auth.user.id,
            actorName: auth.user.name,
            note:
              body.note?.trim() ||
              body.cancellationOrReturnReason?.trim() ||
              undefined,
            timestamp: now,
          },
        ],
        updatedAt: now,
      };

      return buildOrderDetail(db, db.orders[idx], canViewFullCustomer);
    });

    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update order status.",
      },
      { status: 400 }
    );
  }
}

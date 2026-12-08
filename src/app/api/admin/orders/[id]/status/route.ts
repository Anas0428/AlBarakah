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

const STOCK_RESERVED_STATES: OrderStatus[] = [
  "Confirmed",
  "Processing",
  "Dispatched",
  "Delivered",
];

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

      const wasReserved = STOCK_RESERVED_STATES.includes(current.status);
      const willReserve = STOCK_RESERVED_STATES.includes(nextStatus);

      if (!wasReserved && willReserve) {
        for (const item of items) {
          const vIdx = db.variants.findIndex((v) => v.id === item.variantId);
          if (vIdx === -1) continue;
          const variant = db.variants[vIdx];
          if (variant.availableQuantity < item.quantity) {
            throw new Error(
              `Insufficient stock for ${variant.sku} (${variant.availableQuantity} available, ${item.quantity} ordered).`
            );
          }
          db.variants[vIdx] = {
            ...variant,
            availableQuantity: variant.availableQuantity - item.quantity,
          };
          db.inventoryMovements.unshift({
            id: generateServerId("mov"),
            variantId: variant.id,
            quantityChange: -item.quantity,
            reason: "Order Confirmed",
            actorId: auth.user.id,
            actorName: auth.user.name,
            note: `${current.orderNumber} confirmed`,
            timestamp: now,
          });
        }
      }

      if (
        wasReserved &&
        (nextStatus === "Cancelled" || nextStatus === "Returned")
      ) {
        for (const item of items) {
          const vIdx = db.variants.findIndex((v) => v.id === item.variantId);
          if (vIdx === -1) continue;
          const variant = db.variants[vIdx];
          db.variants[vIdx] = {
            ...variant,
            availableQuantity: variant.availableQuantity + item.quantity,
          };
          db.inventoryMovements.unshift({
            id: generateServerId("mov"),
            variantId: variant.id,
            quantityChange: item.quantity,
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

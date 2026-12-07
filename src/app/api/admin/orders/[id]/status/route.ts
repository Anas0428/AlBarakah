import { NextRequest, NextResponse } from "next/server";
import { maskAddress, maskPhoneNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { generateServerId, getDb } from "@/server/db";
import {
  loadOrderWithHistory,
  mapCustomerRow,
  mapOrderItemRow,
  mapVariantRow,
} from "@/server/queries";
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

  const db = getDb();
  const canViewAll = hasPermission(auth.user.role, "orders:view_all");
  const canViewFullCustomer = hasPermission(
    auth.user.role,
    "customers:view_full"
  );

  try {
    const updatedOrder = db.transaction(() => {
      const row = db
        .prepare("SELECT * FROM orders WHERE id = ?")
        .get(id) as Record<string, unknown> | undefined;
      if (!row) throw new Error("Order not found.");

      const current = loadOrderWithHistory(db, row);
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

      const itemRows = db
        .prepare("SELECT * FROM order_items WHERE order_id = ?")
        .all(current.id) as Array<Record<string, unknown>>;
      const items = itemRows.map(mapOrderItemRow);
      const now = new Date().toISOString();

      const wasReserved = STOCK_RESERVED_STATES.includes(current.status);
      const willReserve = STOCK_RESERVED_STATES.includes(nextStatus);

      if (!wasReserved && willReserve) {
        for (const item of items) {
          const vRow = db
            .prepare("SELECT * FROM product_variants WHERE id = ?")
            .get(item.variantId) as Record<string, unknown> | undefined;
          if (!vRow) continue;
          const variant = mapVariantRow(vRow);
          if (variant.availableQuantity < item.quantity) {
            throw new Error(
              `Insufficient stock for ${variant.sku} (${variant.availableQuantity} available, ${item.quantity} ordered).`
            );
          }
          db.prepare(
            "UPDATE product_variants SET available_quantity = ? WHERE id = ?"
          ).run(variant.availableQuantity - item.quantity, variant.id);

          db.prepare(
            `INSERT INTO inventory_movements (id, variant_id, quantity_change, reason, actor_id, actor_name, note, timestamp)
             VALUES (?, ?, ?, 'Order Confirmed', ?, ?, ?, ?)`
          ).run(
            generateServerId("mov"),
            variant.id,
            -item.quantity,
            auth.user.id,
            auth.user.name,
            `${current.orderNumber} confirmed`,
            now
          );
        }
      }

      if (
        wasReserved &&
        (nextStatus === "Cancelled" || nextStatus === "Returned")
      ) {
        for (const item of items) {
          const vRow = db
            .prepare("SELECT * FROM product_variants WHERE id = ?")
            .get(item.variantId) as Record<string, unknown> | undefined;
          if (!vRow) continue;
          const variant = mapVariantRow(vRow);
          db.prepare(
            "UPDATE product_variants SET available_quantity = ? WHERE id = ?"
          ).run(variant.availableQuantity + item.quantity, variant.id);

          db.prepare(
            `INSERT INTO inventory_movements (id, variant_id, quantity_change, reason, actor_id, actor_name, note, timestamp)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            generateServerId("mov"),
            variant.id,
            item.quantity,
            nextStatus === "Returned" ? "Return" : "Order Cancelled",
            auth.user.id,
            auth.user.name,
            `${current.orderNumber} ${nextStatus.toLowerCase()}`,
            now
          );
        }
      }

      const nextPaymentStatus: PaymentStatus =
        nextStatus === "Returned" && current.paymentStatus === "Collected"
          ? "Refunded"
          : current.paymentStatus;

      const reasonVal =
        body.cancellationOrReturnReason?.trim() ||
        current.cancellationOrReturnReason ||
        null;

      db.prepare(
        `UPDATE orders
         SET status = ?, payment_status = ?, cancellation_or_return_reason = ?, updated_at = ?
         WHERE id = ?`
      ).run(nextStatus, nextPaymentStatus, reasonVal, now, current.id);

      db.prepare(
        `INSERT INTO order_status_history (id, order_id, from_status, to_status, actor_id, actor_name, note, timestamp)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        generateServerId("sh"),
        current.id,
        current.status,
        nextStatus,
        auth.user.id,
        auth.user.name,
        body.note?.trim() || body.cancellationOrReturnReason?.trim() || null,
        now
      );

      const refreshedRow = db
        .prepare("SELECT * FROM orders WHERE id = ?")
        .get(current.id) as Record<string, unknown>;
      const updated = loadOrderWithHistory(db, refreshedRow);

      const custRow = db
        .prepare("SELECT * FROM customers WHERE id = ?")
        .get(updated.customerId) as Record<string, unknown> | undefined;
      const customer = custRow ? mapCustomerRow(custRow) : undefined;
      const staffRow = updated.assignedStaffId
        ? (db
            .prepare("SELECT name FROM admin_users WHERE id = ?")
            .get(updated.assignedStaffId) as { name: string } | undefined)
        : undefined;

      const customerView = !customer
        ? {
            id: "unknown",
            name: "Unknown Customer",
            phone: "—",
            deliveryAddress: "—",
            city: "—",
            isMasked: !canViewFullCustomer,
          }
        : canViewFullCustomer
          ? {
              id: customer.id,
              name: customer.name,
              phone: customer.phone,
              deliveryAddress: customer.deliveryAddress,
              city: customer.city,
              isMasked: false,
            }
          : {
              id: customer.id,
              name: customer.name,
              phone: maskPhoneNumber(customer.phone),
              deliveryAddress: maskAddress(
                customer.deliveryAddress,
                customer.city
              ),
              city: customer.city,
              isMasked: true,
            };

      return {
        ...updated,
        customer: customerView,
        items,
        itemCount: items.reduce((s, i) => s + i.quantity, 0),
        assignedStaffName: staffRow?.name ?? "Unassigned",
      };
    })();

    return NextResponse.json({ order: updatedOrder });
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

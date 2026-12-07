import { NextRequest, NextResponse } from "next/server";
import { maskAddress, maskPhoneNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import {
  loadOrderWithHistory,
  mapCustomerRow,
  mapOrderItemRow,
} from "@/server/queries";
import { PaymentMethod, PaymentStatus } from "@/types/domain";

function buildOrderDetailResponse(
  db: ReturnType<typeof getDb>,
  orderId: string,
  canViewFullCustomer: boolean
) {
  const orderRow = db
    .prepare("SELECT * FROM orders WHERE id = ?")
    .get(orderId) as Record<string, unknown> | undefined;
  if (!orderRow) return null;

  const order = loadOrderWithHistory(db, orderRow);
  const custRow = db
    .prepare("SELECT * FROM customers WHERE id = ?")
    .get(order.customerId) as Record<string, unknown> | undefined;
  const customer = custRow ? mapCustomerRow(custRow) : undefined;

  const itemRows = db
    .prepare("SELECT * FROM order_items WHERE order_id = ?")
    .all(order.id) as Array<Record<string, unknown>>;
  const items = itemRows.map(mapOrderItemRow);

  const staffRow = order.assignedStaffId
    ? (db
        .prepare("SELECT name FROM admin_users WHERE id = ?")
        .get(order.assignedStaffId) as { name: string } | undefined)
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
          deliveryAddress: maskAddress(customer.deliveryAddress, customer.city),
          city: customer.city,
          isMasked: true,
        };

  return {
    ...order,
    customer: customerView,
    items,
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    assignedStaffName: staffRow?.name ?? "Unassigned",
  };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(["orders:view_all", "orders:view_assigned"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = getDb();
  const canViewAll = hasPermission(auth.user.role, "orders:view_all");
  const canViewFullCustomer = hasPermission(
    auth.user.role,
    "customers:view_full"
  );

  const detail = buildOrderDetailResponse(db, id, canViewFullCustomer);
  if (!detail) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }
  if (!canViewAll && detail.assignedStaffId !== auth.user.id) {
    return NextResponse.json(
      { error: "You do not have permission to view this order." },
      { status: 403 }
    );
  }

  return NextResponse.json({ order: detail });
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

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM orders WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const canViewAll = hasPermission(auth.user.role, "orders:view_all");
  if (
    !canViewAll &&
    String(existing.assigned_staff_id ?? "") !== auth.user.id
  ) {
    return NextResponse.json(
      { error: "You can only update orders assigned to you." },
      { status: 403 }
    );
  }

  const deliveryFee = Math.max(0, Number(body.deliveryFee) || 0);
  const subtotal = Number(existing.subtotal);
  const discountAmount = Number(existing.discount_amount);
  const totalAmount = Math.max(0, subtotal - discountAmount + deliveryFee);
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE orders
     SET payment_method = ?, payment_status = ?, delivery_fee = ?, total_amount = ?,
         tracking_reference = ?, assigned_staff_id = ?, internal_notes = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    body.paymentMethod ?? String(existing.payment_method),
    body.paymentStatus ?? String(existing.payment_status),
    deliveryFee,
    totalAmount,
    body.trackingReference?.trim() || null,
    body.assignedStaffId || (existing.assigned_staff_id ?? null),
    body.internalNotes ?? String(existing.internal_notes ?? ""),
    now,
    id
  );

  const canViewFullCustomer = hasPermission(
    auth.user.role,
    "customers:view_full"
  );
  const detail = buildOrderDetailResponse(db, id, canViewFullCustomer);
  return NextResponse.json({ order: detail });
}

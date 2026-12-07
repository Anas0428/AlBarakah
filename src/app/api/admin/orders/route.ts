import { NextResponse } from "next/server";
import { maskAddress, maskPhoneNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { loadOrderWithHistory, mapCustomerRow } from "@/server/queries";
import { Customer } from "@/types/domain";

function buildServerCustomerView(
  customer: Customer | undefined,
  canViewFull: boolean
) {
  if (!customer) {
    return {
      id: "unknown",
      name: "Unknown Customer",
      phone: "—",
      deliveryAddress: "—",
      city: "—",
      isMasked: !canViewFull,
    };
  }
  if (canViewFull) {
    return {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      deliveryAddress: customer.deliveryAddress,
      city: customer.city,
      isMasked: false,
    };
  }
  return {
    id: customer.id,
    name: customer.name,
    phone: maskPhoneNumber(customer.phone),
    deliveryAddress: maskAddress(customer.deliveryAddress, customer.city),
    city: customer.city,
    isMasked: true,
  };
}

export async function GET() {
  const auth = await requireAdmin(["orders:view_all", "orders:view_assigned"]);
  if (!auth.ok) return auth.response;

  const db = getDb();
  const canViewAll = hasPermission(auth.user.role, "orders:view_all");
  const canViewFullCustomer = hasPermission(
    auth.user.role,
    "customers:view_full"
  );

  const orderRows = canViewAll
    ? (db
        .prepare("SELECT * FROM orders ORDER BY created_at DESC")
        .all() as Array<Record<string, unknown>>)
    : (db
        .prepare(
          "SELECT * FROM orders WHERE assigned_staff_id = ? ORDER BY created_at DESC"
        )
        .all(auth.user.id) as Array<Record<string, unknown>>);

  const customerRows = db
    .prepare("SELECT * FROM customers")
    .all() as Array<Record<string, unknown>>;
  const customerMap = new Map(
    customerRows.map((r) => {
      const c = mapCustomerRow(r);
      return [c.id, c];
    })
  );

  const adminRows = db
    .prepare("SELECT id, name FROM admin_users")
    .all() as Array<{ id: string; name: string }>;
  const adminMap = new Map(adminRows.map((a) => [a.id, a.name]));

  const itemCountRows = db
    .prepare("SELECT order_id, SUM(quantity) as total_qty FROM order_items GROUP BY order_id")
    .all() as Array<{ order_id: string; total_qty: number }>;
  const countMap = new Map(
    itemCountRows.map((r) => [r.order_id, Number(r.total_qty)])
  );

  const orders = orderRows.map((row) => {
    const order = loadOrderWithHistory(db, row);
    return {
      ...order,
      customer: buildServerCustomerView(
        customerMap.get(order.customerId),
        canViewFullCustomer
      ),
      itemCount: countMap.get(order.id) ?? 0,
      assignedStaffName: order.assignedStaffId
        ? (adminMap.get(order.assignedStaffId) ?? "Unassigned")
        : "Unassigned",
    };
  });

  return NextResponse.json({ orders });
}

import { NextResponse } from "next/server";
import { maskAddress, maskPhoneNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { loadOrderWithHistory, mapCustomerRow } from "@/server/queries";

export async function GET() {
  const auth = await requireAdmin([
    "customers:view_full",
    "customers:view_limited",
  ]);
  if (!auth.ok) return auth.response;

  const db = getDb();
  const canViewFull = hasPermission(auth.user.role, "customers:view_full");

  const customerRows = db
    .prepare("SELECT * FROM customers")
    .all() as Array<Record<string, unknown>>;
  const orderRows = db
    .prepare("SELECT * FROM orders ORDER BY created_at DESC")
    .all() as Array<Record<string, unknown>>;
  const allOrders = orderRows.map((r) => loadOrderWithHistory(db, r));

  const customers = customerRows
    .map((row) => {
      const customer = mapCustomerRow(row);
      const custOrders = allOrders.filter((o) => o.customerId === customer.id);
      const qualifying = custOrders.filter(
        (o) => o.status !== "Cancelled" && o.status !== "Returned"
      );
      const totalSpent = qualifying.reduce(
        (sum, o) => sum + (o.subtotal - o.discountAmount),
        0
      );

      return {
        ...customer,
        phone: canViewFull ? customer.phone : maskPhoneNumber(customer.phone),
        email: canViewFull ? customer.email : undefined,
        deliveryAddress: canViewFull
          ? customer.deliveryAddress
          : maskAddress(customer.deliveryAddress, customer.city),
        notes: canViewFull ? customer.notes : "Restricted to authorized staff.",
        orderCount: custOrders.length,
        qualifyingOrderCount: qualifying.length,
        totalSpent,
        lastOrderAt: custOrders[0]?.createdAt ?? null,
        isRepeatCustomer: qualifying.length >= 2,
        isMasked: !canViewFull,
      };
    })
    .sort((a, b) => b.totalSpent - a.totalSpent);

  return NextResponse.json({ customers });
}

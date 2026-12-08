import { NextResponse } from "next/server";
import { maskAddress, maskPhoneNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { readDbSnapshot } from "@/server/db";

export async function GET() {
  const auth = await requireAdmin([
    "customers:view_full",
    "customers:view_limited",
  ]);
  if (!auth.ok) return auth.response;

  const db = await readDbSnapshot();
  const canViewFull = hasPermission(auth.user.role, "customers:view_full");

  const customers = db.customers
    .map((customer) => {
      const custOrders = db.orders
        .filter((o) => o.customerId === customer.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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

import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { readDbSnapshot } from "@/server/db";
import { buildOrderSummary } from "@/server/queries";

export async function GET() {
  const auth = await requireAdmin(["orders:view_all", "orders:view_assigned"]);
  if (!auth.ok) return auth.response;

  const db = await readDbSnapshot();
  const canViewAll = hasPermission(auth.user.role, "orders:view_all");
  const canViewFullCustomer = hasPermission(
    auth.user.role,
    "customers:view_full"
  );

  const visibleOrders = canViewAll
    ? db.orders
    : db.orders.filter((o) => o.assignedStaffId === auth.user.id);

  const orders = [...visibleOrders]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((o) => buildOrderSummary(db, o, canViewFullCustomer));

  return NextResponse.json({ orders });
}

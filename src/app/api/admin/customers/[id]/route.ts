import { NextRequest, NextResponse } from "next/server";
import { maskAddress, maskPhoneNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { loadOrderWithHistory, mapCustomerRow } from "@/server/queries";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin([
    "customers:view_full",
    "customers:view_limited",
  ]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const db = getDb();
  const canViewFull = hasPermission(auth.user.role, "customers:view_full");

  const row = db
    .prepare("SELECT * FROM customers WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  if (!row) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const customer = mapCustomerRow(row);
  const orderRows = db
    .prepare("SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC")
    .all(customer.id) as Array<Record<string, unknown>>;
  const orders = orderRows.map((r) => loadOrderWithHistory(db, r));
  const qualifying = orders.filter(
    (o) => o.status !== "Cancelled" && o.status !== "Returned"
  );
  const totalSpent = qualifying.reduce(
    (sum, o) => sum + (o.subtotal - o.discountAmount),
    0
  );

  return NextResponse.json({
    customer: {
      ...customer,
      phone: canViewFull ? customer.phone : maskPhoneNumber(customer.phone),
      email: canViewFull ? customer.email : undefined,
      deliveryAddress: canViewFull
        ? customer.deliveryAddress
        : maskAddress(customer.deliveryAddress, customer.city),
      notes: canViewFull ? customer.notes : "Restricted to authorized staff.",
      orderCount: orders.length,
      qualifyingOrderCount: qualifying.length,
      totalSpent,
      lastOrderAt: orders[0]?.createdAt ?? null,
      isRepeatCustomer: qualifying.length >= 2,
      isMasked: !canViewFull,
      orders,
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin("customers:write_notes");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: { notes?: string };
  try {
    body = (await req.json()) as { notes?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const db = getDb();
  const exists = db.prepare("SELECT id FROM customers WHERE id = ?").get(id);
  if (!exists) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  db.prepare("UPDATE customers SET notes = ? WHERE id = ?").run(
    (body.notes ?? "").trim(),
    id
  );
  const row = db
    .prepare("SELECT * FROM customers WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return NextResponse.json({ customer: mapCustomerRow(row) });
}

import { NextRequest, NextResponse } from "next/server";
import { maskAddress, maskPhoneNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { mutateDb, readDbSnapshot } from "@/server/db";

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
  const db = await readDbSnapshot();
  const canViewFull = hasPermission(auth.user.role, "customers:view_full");

  const customer = db.customers.find((c) => c.id === id);
  if (!customer) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const orders = db.orders
    .filter((o) => o.customerId === customer.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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

  try {
    const customer = await mutateDb((db) => {
      const idx = db.customers.findIndex((c) => c.id === id);
      if (idx === -1) throw new Error("Customer not found.");
      db.customers[idx] = {
        ...db.customers[idx],
        notes: (body.notes ?? "").trim(),
      };
      return db.customers[idx];
    });
    return NextResponse.json({ customer });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Customer not found." },
      { status: 404 }
    );
  }
}

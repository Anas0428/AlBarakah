import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { readDbSnapshot } from "@/server/db";
import { sanitizeAdminUser } from "@/server/queries";

export async function GET() {
  const auth = await requireAdmin([
    "staff:manage",
    "orders:view_all",
    "orders:view_assigned",
  ]);
  if (!auth.ok) return auth.response;

  const db = await readDbSnapshot();
  return NextResponse.json({
    users: db.adminUsers.map(sanitizeAdminUser),
  });
}

import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { mapAdminUserRow } from "@/server/queries";

export async function GET() {
  const auth = await requireAdmin([
    "staff:manage",
    "orders:view_all",
    "orders:view_assigned",
  ]);
  if (!auth.ok) return auth.response;

  const db = getDb();
  const rows = db
    .prepare("SELECT id, name, email, role, status, last_active_at FROM admin_users")
    .all() as Array<Record<string, unknown>>;

  return NextResponse.json({ users: rows.map(mapAdminUserRow) });
}

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { mapAdminUserRow } from "@/server/queries";
import { AdminAccountStatus, AdminRole } from "@/types/domain";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin("staff:manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: { role?: AdminRole; status?: AdminAccountStatus };
  try {
    body = (await req.json()) as { role?: AdminRole; status?: AdminAccountStatus };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const db = getDb();
  const row = db
    .prepare("SELECT id, name, email, role, status, last_active_at FROM admin_users WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  if (!row) {
    return NextResponse.json(
      { error: "Admin user not found." },
      { status: 404 }
    );
  }

  const nextRole = body.role ?? (row.role as AdminRole);
  const nextStatus = body.status ?? (row.status as AdminAccountStatus);

  db.prepare("UPDATE admin_users SET role = ?, status = ? WHERE id = ?").run(
    nextRole,
    nextStatus,
    id
  );

  const updated = db
    .prepare("SELECT id, name, email, role, status, last_active_at FROM admin_users WHERE id = ?")
    .get(id) as Record<string, unknown>;
  return NextResponse.json({ user: mapAdminUserRow(updated) });
}

import { NextRequest, NextResponse } from "next/server";
import { ALL_ROLES, ROLE_DEFINITIONS } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { mutateDb } from "@/server/db";
import { sanitizeAdminUser } from "@/server/queries";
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

  if (body.role && !ALL_ROLES.includes(body.role)) {
    return NextResponse.json(
      { error: "Role must be Super Admin or Manager." },
      { status: 400 }
    );
  }

  try {
    const user = await mutateDb((db) => {
      const idx = db.adminUsers.findIndex((u) => u.id === id);
      if (idx === -1) throw new Error("Admin user not found.");
      // Prevent admins from locking themselves out of staff management.
      if (id === auth.user.id && (body.role || body.status)) {
        throw new Error("You cannot change your own role or account status.");
      }
      const nextRole = body.role ?? db.adminUsers[idx].role;
      db.adminUsers[idx] = {
        ...db.adminUsers[idx],
        role: nextRole,
        permissions: ROLE_DEFINITIONS[nextRole].permissions,
        status: body.status ?? db.adminUsers[idx].status,
      };
      return sanitizeAdminUser(db.adminUsers[idx]);
    });
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin user not found." },
      { status: 404 }
    );
  }
}

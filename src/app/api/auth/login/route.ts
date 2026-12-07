import { NextRequest, NextResponse } from "next/server";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import { attachSessionCookie, isHttpsRequest } from "@/server/auth";
import { getDb, verifyPassword } from "@/server/db";
import { checkRateLimit, getClientIp } from "@/server/rateLimit";
import { AdminRole, AdminUser } from "@/types/domain";

interface LoginAdminRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: AdminRole;
  status: "active" | "suspended";
  last_active_at: string;
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`login:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: { email?: string; password?: string };
  try {
    body = (await req.json()) as { email?: string; password?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 }
    );
  }

  const db = getDb();
  const row = db
    .prepare("SELECT * FROM admin_users WHERE lower(email) = ?")
    .get(email) as LoginAdminRow | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  if (row.status !== "active") {
    return NextResponse.json(
      { error: "This staff account is suspended. Contact the Owner." },
      { status: 403 }
    );
  }

  const now = new Date().toISOString();
  db.prepare("UPDATE admin_users SET last_active_at = ? WHERE id = ?").run(
    now,
    row.id
  );

  const user: AdminUser = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    permissions: ROLE_DEFINITIONS[row.role].permissions,
    status: row.status,
    lastActiveAt: now,
  };

  const res = NextResponse.json({ user });
  return attachSessionCookie(res, user.id, user.role, isHttpsRequest(req));
}

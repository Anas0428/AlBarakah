import { NextRequest, NextResponse } from "next/server";
import { ALL_ROLES, ROLE_DEFINITIONS } from "@/lib/permissions";
import { requireAdmin } from "@/server/auth";
import { generateServerId, hashPassword, mutateDb, readDbSnapshot } from "@/server/db";
import { sanitizeAdminUser } from "@/server/queries";
import { AdminRole } from "@/types/domain";

export async function GET() {
  const auth = await requireAdmin("staff:manage");
  if (!auth.ok) return auth.response;

  const db = await readDbSnapshot();
  return NextResponse.json({
    users: db.adminUsers.map(sanitizeAdminUser),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("staff:manage");
  if (!auth.ok) return auth.response;

  let body: {
    name?: string;
    email?: string;
    password?: string;
    role?: AdminRole;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const name = body.name?.trim() ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  const role = body.role;

  if (!name || !email || !password || !role) {
    return NextResponse.json(
      { error: "Name, email, password, and role are required." },
      { status: 400 }
    );
  }
  if (!ALL_ROLES.includes(role)) {
    return NextResponse.json(
      { error: "Role must be Super Admin or Manager." },
      { status: 400 }
    );
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters." },
      { status: 400 }
    );
  }

  try {
    const user = await mutateDb((db) => {
      if (db.adminUsers.some((u) => u.email.toLowerCase() === email)) {
        throw new Error("An account with this email already exists.");
      }
      const created = {
        id: generateServerId("adm"),
        name,
        email,
        passwordHash: hashPassword(password),
        role,
        permissions: ROLE_DEFINITIONS[role].permissions,
        status: "active" as const,
        lastActiveAt: new Date().toISOString(),
      };
      db.adminUsers.push(created);
      return sanitizeAdminUser(created);
    });
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create account." },
      { status: 400 }
    );
  }
}

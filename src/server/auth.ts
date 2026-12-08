import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  hasAnyPermission,
  hasPermission,
  ROLE_DEFINITIONS,
} from "@/lib/permissions";
import { AdminRole, AdminUser, Permission } from "@/types/domain";
import { readDbSnapshot } from "./db";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "./token";

export { SESSION_COOKIE_NAME, signSessionToken, verifySessionToken };

export async function getSessionAdminUser(): Promise<AdminUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  const snapshot = await readDbSnapshot();
  const row = snapshot.adminUsers.find((u) => u.id === payload.uid);
  if (!row || row.status !== "active") {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    permissions: ROLE_DEFINITIONS[row.role].permissions,
    status: row.status,
    lastActiveAt: row.lastActiveAt,
  };
}

export async function requireAdmin(
  required?: Permission | Permission[]
): Promise<
  | { ok: true; user: AdminUser }
  | { ok: false; response: NextResponse }
> {
  const user = await getSessionAdminUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  if (required) {
    const allowed = Array.isArray(required)
      ? hasAnyPermission(user.role, required)
      : hasPermission(user.role, required);
    if (!allowed) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Insufficient permissions for this action." },
          { status: 403 }
        ),
      };
    }
  }

  return { ok: true, user };
}

export function isHttpsRequest(req: NextRequest): boolean {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return req.nextUrl.protocol === "https:";
}

export function attachSessionCookie(
  response: NextResponse,
  userId: string,
  role: AdminRole,
  secure = false
): NextResponse {
  const token = signSessionToken(userId, role);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure,
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

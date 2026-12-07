import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  hasAnyPermission,
  hasPermission,
  ROLE_DEFINITIONS,
} from "@/lib/permissions";
import { AdminRole, AdminUser, Permission } from "@/types/domain";
import { getDb } from "./db";

export const SESSION_COOKIE_NAME = "albarakah_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const globalForSecret = globalThis as unknown as {
  __albarakahFallbackSecret?: string;
};

function getAuthSecret(): string {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
    return process.env.AUTH_SECRET;
  }
  if (!globalForSecret.__albarakahFallbackSecret) {
    globalForSecret.__albarakahFallbackSecret = crypto
      .randomBytes(32)
      .toString("hex");
  }
  return globalForSecret.__albarakahFallbackSecret;
}

interface SessionPayload {
  uid: string;
  role: AdminRole;
  exp: number;
}

export function signSessionToken(userId: string, role: AdminRole): string {
  const payload: SessionPayload = {
    uid: userId,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.uid || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  status: "active" | "suspended";
  last_active_at: string;
}

export async function getSessionAdminUser(): Promise<AdminUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, name, email, role, status, last_active_at
       FROM admin_users
       WHERE id = ?`
    )
    .get(payload.uid) as AdminUserRow | undefined;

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
    lastActiveAt: row.last_active_at,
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

import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie, isHttpsRequest } from "@/server/auth";
import { mutateDb, readDbSnapshot, verifyPassword } from "@/server/db";
import { sanitizeAdminUser } from "@/server/queries";
import { checkRateLimit, getClientIp } from "@/server/rateLimit";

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

  const snapshot = await readDbSnapshot();
  const matched = snapshot.adminUsers.find(
    (u) => u.email.toLowerCase() === email
  );

  if (!matched || !verifyPassword(password, matched.passwordHash)) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  if (matched.status !== "active") {
    return NextResponse.json(
      { error: "This staff account is suspended. Contact the Owner." },
      { status: 403 }
    );
  }

  const updatedUser = await mutateDb((db) => {
    const idx = db.adminUsers.findIndex((u) => u.id === matched.id);
    const now = new Date().toISOString();
    if (idx !== -1) {
      db.adminUsers[idx] = { ...db.adminUsers[idx], lastActiveAt: now };
      return sanitizeAdminUser(db.adminUsers[idx]);
    }
    return sanitizeAdminUser(matched);
  });

  const res = NextResponse.json({ user: updatedUser });
  return attachSessionCookie(
    res,
    updatedUser.id,
    updatedUser.role,
    isHttpsRequest(req)
  );
}

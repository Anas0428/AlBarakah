import crypto from "node:crypto";
import { AdminRole } from "@/types/domain";

export const SESSION_COOKIE_NAME = "albarakah_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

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

export interface SessionPayload {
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

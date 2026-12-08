import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { resetDbSnapshot } from "@/server/db";

export async function POST() {
  const auth = await requireAdmin("staff:manage");
  if (!auth.ok) return auth.response;

  await resetDbSnapshot();
  return NextResponse.json({ ok: true });
}

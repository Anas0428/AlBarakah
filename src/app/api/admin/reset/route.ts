import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { getDb, seedDatabase } from "@/server/db";

export async function POST() {
  const auth = await requireAdmin("staff:manage");
  if (!auth.ok) return auth.response;

  const db = getDb();
  seedDatabase(db);
  return NextResponse.json({ ok: true });
}

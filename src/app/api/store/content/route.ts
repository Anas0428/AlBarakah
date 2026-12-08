import { connection, NextResponse } from "next/server";
import { readDbSnapshot } from "@/server/db";

export async function GET() {
  await connection();
  const db = await readDbSnapshot();
  return NextResponse.json(db.storeContent);
}

import { connection, NextResponse } from "next/server";
import { getDb } from "@/server/db";
import { getStoreContentFromDb } from "@/server/queries";

export async function GET() {
  await connection();
  const db = getDb();
  return NextResponse.json(getStoreContentFromDb(db));
}

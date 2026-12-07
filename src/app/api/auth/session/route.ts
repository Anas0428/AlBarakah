import { NextResponse } from "next/server";
import { getSessionAdminUser } from "@/server/auth";

export async function GET() {
  const user = await getSessionAdminUser();
  return NextResponse.json({ user });
}

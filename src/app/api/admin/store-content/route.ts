import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { mutateDb, readDbSnapshot } from "@/server/db";
import { StoreContent } from "@/types/domain";

export async function GET() {
  const auth = await requireAdmin("promotions:view");
  if (!auth.ok) return auth.response;

  const db = await readDbSnapshot();
  return NextResponse.json({ storeContent: db.storeContent });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin("promotions:write");
  if (!auth.ok) return auth.response;

  let content: StoreContent;
  try {
    content = (await req.json()) as StoreContent;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const storeContent = await mutateDb((db) => {
    db.storeContent = content;
    return db.storeContent;
  });

  return NextResponse.json({ storeContent });
}

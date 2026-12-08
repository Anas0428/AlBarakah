import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { mutateDb } from "@/server/db";

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin("promotions:write");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const promotion = await mutateDb((db) => {
      const idx = db.promotions.findIndex((p) => p.id === id);
      if (idx === -1) throw new Error("Promotion not found.");
      db.promotions[idx] = {
        ...db.promotions[idx],
        isActive: !db.promotions[idx].isActive,
      };
      return db.promotions[idx];
    });
    return NextResponse.json({ promotion });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Promotion not found." },
      { status: 404 }
    );
  }
}

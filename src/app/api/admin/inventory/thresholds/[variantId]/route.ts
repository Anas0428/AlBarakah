import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { mutateDb } from "@/server/db";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ variantId: string }> }
) {
  const auth = await requireAdmin("inventory:thresholds");
  if (!auth.ok) return auth.response;

  const { variantId } = await context.params;
  let body: { threshold?: number };
  try {
    body = (await req.json()) as { threshold?: number };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const threshold = Math.max(0, Math.floor(Number(body.threshold)));
  if (!Number.isFinite(threshold)) {
    return NextResponse.json({ error: "Invalid threshold." }, { status: 400 });
  }

  try {
    const variant = await mutateDb((db) => {
      const idx = db.variants.findIndex((v) => v.id === variantId);
      if (idx === -1) throw new Error("Product variant not found.");
      db.variants[idx] = { ...db.variants[idx], lowStockThreshold: threshold };
      return db.variants[idx];
    });
    return NextResponse.json({ variant });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Product variant not found.",
      },
      { status: 404 }
    );
  }
}

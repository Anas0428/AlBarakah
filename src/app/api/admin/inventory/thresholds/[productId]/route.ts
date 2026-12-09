import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { mutateDb } from "@/server/db";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ productId: string }> }
) {
  const auth = await requireAdmin("inventory:thresholds");
  if (!auth.ok) return auth.response;

  const { productId } = await context.params;
  let body: { percent?: number };
  try {
    body = (await req.json()) as { percent?: number };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const percent = Number(body.percent);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    return NextResponse.json(
      { error: "Threshold must be a percentage between 0 and 100." },
      { status: 400 }
    );
  }

  try {
    const product = await mutateDb((db) => {
      const idx = db.products.findIndex((p) => p.id === productId);
      if (idx === -1) throw new Error("Product not found.");
      db.products[idx] = {
        ...db.products[idx],
        lowStockThresholdPercent: percent,
      };
      return db.products[idx];
    });
    return NextResponse.json({ product });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Product not found.",
      },
      { status: 404 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import type { SavePromotionInput } from "@/services/promotionService";
import { requireAdmin } from "@/server/auth";
import { generateServerId, mutateDb, readDbSnapshot } from "@/server/db";
import { Promotion } from "@/types/domain";

export async function GET() {
  const auth = await requireAdmin("promotions:view");
  if (!auth.ok) return auth.response;

  const db = await readDbSnapshot();
  const promotions = [...db.promotions].sort((a, b) =>
    b.validTo.localeCompare(a.validTo)
  );
  return NextResponse.json({ promotions });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin("promotions:write");
  if (!auth.ok) return auth.response;

  let input: SavePromotionInput;
  try {
    input = (await req.json()) as SavePromotionInput;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const code = input.code?.trim().toUpperCase() ?? "";
  if (!code) {
    return NextResponse.json(
      { error: "Discount code is required." },
      { status: 400 }
    );
  }

  const minOrderAmount =
    input.minOrderAmount && input.minOrderAmount > 0
      ? Number(input.minOrderAmount)
      : undefined;

  try {
    const promotion = await mutateDb((db) => {
      if (input.id) {
        const idx = db.promotions.findIndex((p) => p.id === input.id);
        if (idx === -1) throw new Error("Promotion not found.");
        db.promotions[idx] = {
          ...db.promotions[idx],
          code,
          description: (input.description ?? "").trim(),
          discountType: input.discountType,
          discountValue: Number(input.discountValue),
          minOrderAmount,
          validFrom: input.validFrom,
          validTo: input.validTo,
          usageLimit: Math.max(1, Math.floor(Number(input.usageLimit) || 1)),
          isActive: Boolean(input.isActive),
        };
        return db.promotions[idx];
      }

      if (db.promotions.some((p) => p.code.toUpperCase() === code)) {
        throw new Error(`Promotion code "${code}" already exists.`);
      }

      const created: Promotion = {
        id: generateServerId("promo"),
        code,
        description: (input.description ?? "").trim(),
        discountType: input.discountType,
        discountValue: Number(input.discountValue),
        minOrderAmount,
        validFrom: input.validFrom,
        validTo: input.validTo,
        usageLimit: Math.max(1, Math.floor(Number(input.usageLimit) || 1)),
        usageCount: 0,
        isActive: Boolean(input.isActive),
      };
      db.promotions.unshift(created);
      return created;
    });

    return NextResponse.json({ promotion }, { status: input.id ? 200 : 201 });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to save promotion.";
    const status = msg.includes("already exists") ? 409 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { formatCurrency } from "@/lib/format";
import { getDb } from "@/server/db";
import { mapPromotionRow } from "@/server/queries";

export async function POST(req: NextRequest) {
  let body: { code?: string; subtotal?: number };
  try {
    body = (await req.json()) as { code?: string; subtotal?: number };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const code = body.code?.trim().toUpperCase() ?? "";
  const subtotal = Math.max(0, Number(body.subtotal) || 0);

  if (!code) {
    return NextResponse.json({
      valid: false,
      code: "",
      discountAmount: 0,
      message: "Enter a discount code.",
    });
  }

  const db = getDb();
  const row = db
    .prepare("SELECT * FROM promotions WHERE upper(code) = ?")
    .get(code) as Record<string, unknown> | undefined;

  if (!row) {
    return NextResponse.json({
      valid: false,
      code,
      discountAmount: 0,
      message: `Discount code "${code}" was not found.`,
    });
  }

  const promo = mapPromotionRow(row);
  const today = new Date().toISOString().slice(0, 10);

  if (!promo.isActive) {
    return NextResponse.json({
      valid: false,
      code,
      discountAmount: 0,
      message: `Code "${code}" is currently inactive.`,
    });
  }
  if (promo.validFrom > today) {
    return NextResponse.json({
      valid: false,
      code,
      discountAmount: 0,
      message: `Code "${code}" starts on ${promo.validFrom}.`,
    });
  }
  if (promo.validTo < today) {
    return NextResponse.json({
      valid: false,
      code,
      discountAmount: 0,
      message: `Code "${code}" has expired.`,
    });
  }
  if (promo.usageCount >= promo.usageLimit) {
    return NextResponse.json({
      valid: false,
      code,
      discountAmount: 0,
      message: `Code "${code}" has reached its usage limit.`,
    });
  }
  if (promo.minOrderAmount && subtotal < promo.minOrderAmount) {
    return NextResponse.json({
      valid: false,
      code,
      discountAmount: 0,
      message: `Minimum order of ${formatCurrency(promo.minOrderAmount)} required for ${code}.`,
    });
  }

  const rawDiscount =
    promo.discountType === "percentage"
      ? Math.round((subtotal * promo.discountValue) / 100)
      : promo.discountValue;
  const discountAmount = Math.min(subtotal, rawDiscount);

  return NextResponse.json({
    valid: true,
    code,
    discountAmount,
    message: `Applied ${code}: saving ${formatCurrency(discountAmount)}.`,
    promotion: promo,
  });
}

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import { getStoreContentFromDb } from "@/server/queries";
import { StoreContent } from "@/types/domain";

export async function GET() {
  const auth = await requireAdmin("promotions:view");
  if (!auth.ok) return auth.response;

  const db = getDb();
  return NextResponse.json({ storeContent: getStoreContentFromDb(db) });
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

  const db = getDb();
  db.prepare(
    `UPDATE store_content
     SET banners_json = ?, shipping_info = ?, return_policy = ?,
         contact_phone = ?, whatsapp_order_number = ?, contact_email = ?,
         store_address = ?, faqs_json = ?
     WHERE id = 'default'`
  ).run(
    JSON.stringify(content.banners ?? []),
    content.shippingInfo ?? "",
    content.returnPolicy ?? "",
    content.contactPhone ?? "",
    content.whatsappOrderNumber ?? "",
    content.contactEmail ?? "",
    content.storeAddress ?? "",
    JSON.stringify(content.faqs ?? [])
  );

  return NextResponse.json({ storeContent: getStoreContentFromDb(db) });
}

import { NextRequest, NextResponse } from "next/server";
import {
  buildFormattedWhatsAppMessage,
  formatWaMeLink,
} from "@/lib/storefrontHelpers";
import { getDb } from "@/server/db";
import {
  getStoreContentFromDb,
  loadOrderWithHistory,
  mapCustomerRow,
  mapOrderItemRow,
} from "@/server/queries";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;
  const db = getDb();

  const orderRow = db
    .prepare("SELECT * FROM orders WHERE order_number = ?")
    .get(orderNumber) as Record<string, unknown> | undefined;

  if (!orderRow) {
    return NextResponse.json({ receipt: null }, { status: 404 });
  }

  const order = loadOrderWithHistory(db, orderRow);
  const custRow = db
    .prepare("SELECT * FROM customers WHERE id = ?")
    .get(order.customerId) as Record<string, unknown> | undefined;
  if (!custRow) {
    return NextResponse.json({ receipt: null }, { status: 404 });
  }

  const customer = mapCustomerRow(custRow);
  const itemRows = db
    .prepare("SELECT * FROM order_items WHERE order_id = ?")
    .all(order.id) as Array<Record<string, unknown>>;
  const items = itemRows.map(mapOrderItemRow);

  const storeContent = getStoreContentFromDb(db);
  const formattedMessage = buildFormattedWhatsAppMessage({
    orderNumber: order.orderNumber,
    customerName: customer.name,
    phone: customer.phone,
    deliveryAddress: customer.deliveryAddress,
    city: customer.city,
    items,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    promotionCode: order.promotionCode,
    deliveryFee: order.deliveryFee,
    totalAmount: order.totalAmount,
  });

  return NextResponse.json({
    receipt: {
      order,
      items,
      customer,
      whatsappPhone: storeContent.whatsappOrderNumber,
      formattedMessage,
      whatsappUrl: formatWaMeLink(
        storeContent.whatsappOrderNumber,
        formattedMessage
      ),
    },
  });
}

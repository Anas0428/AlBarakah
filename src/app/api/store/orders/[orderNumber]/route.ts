import { connection, NextRequest, NextResponse } from "next/server";
import {
  buildFormattedWhatsAppMessage,
  formatWaMeLink,
} from "@/lib/storefrontHelpers";
import { readDbSnapshot } from "@/server/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  await connection();
  const { orderNumber } = await context.params;
  const db = await readDbSnapshot();

  const order = db.orders.find((o) => o.orderNumber === orderNumber);
  if (!order) {
    return NextResponse.json({ receipt: null }, { status: 404 });
  }

  const customer = db.customers.find((c) => c.id === order.customerId);
  if (!customer) {
    return NextResponse.json({ receipt: null }, { status: 404 });
  }

  const items = db.orderItems.filter((i) => i.orderId === order.id);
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
      whatsappPhone: db.storeContent.whatsappOrderNumber,
      formattedMessage,
      whatsappUrl: formatWaMeLink(
        db.storeContent.whatsappOrderNumber,
        formattedMessage
      ),
    },
  });
}

import { NextRequest, NextResponse } from "next/server";
import {
  buildFormattedWhatsAppMessage,
  calculateDeliveryFee,
  formatWaMeLink,
  getEffectiveUnitPrice,
} from "@/lib/storefrontHelpers";
import { generateServerId, getDb } from "@/server/db";
import {
  getStoreContentFromDb,
  mapProductRow,
  mapPromotionRow,
  mapVariantRow,
} from "@/server/queries";
import { checkRateLimit, getClientIp } from "@/server/rateLimit";
import { Customer, Order, OrderItem } from "@/types/domain";

interface CheckoutBody {
  customerName?: string;
  phone?: string;
  deliveryAddress?: string;
  city?: string;
  orderNotes?: string;
  promotionCode?: string;
  items?: Array<{
    productId: string;
    variantId: string;
    quantity: number;
  }>;
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`checkout:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many checkout requests. Please wait a minute." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: CheckoutBody;
  try {
    body = (await req.json()) as CheckoutBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const customerName = body.customerName?.trim() ?? "";
  const phone = body.phone?.trim() ?? "";
  const deliveryAddress = body.deliveryAddress?.trim() ?? "";
  const city = body.city?.trim() ?? "";
  const orderNotes = body.orderNotes?.trim() ?? "";
  const reqItems = Array.isArray(body.items) ? body.items : [];

  if (!customerName || !phone || !deliveryAddress || !city) {
    return NextResponse.json(
      { error: "Name, phone number, city, and delivery address are required." },
      { status: 400 }
    );
  }
  if (reqItems.length === 0) {
    return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
  }

  const db = getDb();
  const now = new Date().toISOString();

  try {
    const receipt = db.transaction(() => {
      const orderId = generateServerId("ord");
      const orderCount = (
        db.prepare("SELECT COUNT(*) as c FROM orders").get() as { c: number }
      ).c;
      const orderNumber = `ALB-2026-${1009 + orderCount}`;

      const orderItems: OrderItem[] = [];
      let subtotal = 0;

      for (const reqItem of reqItems) {
        const prodRow = db
          .prepare(
            "SELECT * FROM products WHERE id = ? AND status = 'published' AND visibility = 'visible'"
          )
          .get(reqItem.productId) as Record<string, unknown> | undefined;

        const varRow = db
          .prepare(
            "SELECT * FROM product_variants WHERE id = ? AND product_id = ?"
          )
          .get(reqItem.variantId, reqItem.productId) as
          | Record<string, unknown>
          | undefined;

        if (!prodRow || !varRow) {
          throw new Error("One of the selected items is no longer available.");
        }

        const product = mapProductRow(prodRow);
        const variant = mapVariantRow(varRow);
        const qty = Math.floor(Number(reqItem.quantity));

        if (variant.availableQuantity <= 0) {
          throw new Error(
            `${product.name} (${variant.size} / ${variant.color}) is out of stock.`
          );
        }
        if (!Number.isFinite(qty) || qty < 1 || qty > variant.availableQuantity) {
          throw new Error(
            `Only ${variant.availableQuantity} unit(s) available for ${product.name} (${variant.size} / ${variant.color}).`
          );
        }

        const unitPrice = getEffectiveUnitPrice(product, variant);
        subtotal += unitPrice * qty;

        orderItems.push({
          id: generateServerId("oi"),
          orderId,
          productId: product.id,
          variantId: variant.id,
          productName: product.name,
          variantLabel: `${variant.size} / ${variant.color}`,
          sku: variant.sku,
          quantity: qty,
          unitPrice,
        });
      }

      let discountAmount = 0;
      let appliedCode: string | undefined;
      if (body.promotionCode?.trim()) {
        const code = body.promotionCode.trim().toUpperCase();
        const promoRow = db
          .prepare("SELECT * FROM promotions WHERE upper(code) = ?")
          .get(code) as Record<string, unknown> | undefined;

        if (promoRow) {
          const promo = mapPromotionRow(promoRow);
          const today = now.slice(0, 10);
          const eligible =
            promo.isActive &&
            promo.validFrom <= today &&
            promo.validTo >= today &&
            promo.usageCount < promo.usageLimit &&
            (!promo.minOrderAmount || subtotal >= promo.minOrderAmount);

          if (eligible) {
            const rawDiscount =
              promo.discountType === "percentage"
                ? Math.round((subtotal * promo.discountValue) / 100)
                : promo.discountValue;
            discountAmount = Math.min(subtotal, rawDiscount);
            appliedCode = promo.code;
            db.prepare(
              "UPDATE promotions SET usage_count = usage_count + 1 WHERE id = ?"
            ).run(promo.id);
          }
        }
      }

      const deliveryFee = calculateDeliveryFee(subtotal - discountAmount);
      const totalAmount = Math.max(0, subtotal - discountAmount + deliveryFee);

      // Match existing customer by normalized phone or create new
      const normalizedPhone = phone.replace(/\s+/g, "");
      const existingCustomers = db
        .prepare("SELECT * FROM customers")
        .all() as Array<Record<string, unknown>>;
      const matched = existingCustomers.find(
        (c) => String(c.phone).replace(/\s+/g, "") === normalizedPhone
      );

      let customer: Customer;
      if (matched) {
        customer = {
          id: String(matched.id),
          name: customerName,
          phone,
          email: matched.email ? String(matched.email) : undefined,
          deliveryAddress,
          city,
          notes: String(matched.notes ?? ""),
          createdAt: String(matched.created_at),
        };
        db.prepare(
          "UPDATE customers SET name = ?, delivery_address = ?, city = ? WHERE id = ?"
        ).run(customerName, deliveryAddress, city, customer.id);
      } else {
        customer = {
          id: generateServerId("cust"),
          name: customerName,
          phone,
          deliveryAddress,
          city,
          notes: orderNotes ? `Checkout note: ${orderNotes}` : "",
          createdAt: now,
        };
        db.prepare(
          `INSERT INTO customers (id, name, phone, email, delivery_address, city, notes, created_at)
           VALUES (?, ?, ?, NULL, ?, ?, ?, ?)`
        ).run(
          customer.id,
          customer.name,
          customer.phone,
          customer.deliveryAddress,
          customer.city,
          customer.notes,
          customer.createdAt
        );
      }

      const internalNotes = orderNotes
        ? `Customer checkout note: ${orderNotes}`
        : "Submitted from customer storefront WhatsApp checkout.";

      db.prepare(
        `INSERT INTO orders (id, order_number, customer_id, status, subtotal, discount_amount, delivery_fee, total_amount, payment_method, payment_status, tracking_reference, promotion_code, assigned_staff_id, internal_notes, cancellation_or_return_reason, whatsapp_handoff_at, created_at, updated_at)
         VALUES (?, ?, ?, 'New', ?, ?, ?, ?, 'WhatsApp Manual', 'Unpaid', NULL, ?, 'adm-staff', ?, NULL, ?, ?, ?)`
      ).run(
        orderId,
        orderNumber,
        customer.id,
        subtotal,
        discountAmount,
        deliveryFee,
        totalAmount,
        appliedCode ?? null,
        internalNotes,
        now,
        now,
        now
      );

      const historyId = generateServerId("sh");
      db.prepare(
        `INSERT INTO order_status_history (id, order_id, from_status, to_status, actor_id, actor_name, note, timestamp)
         VALUES (?, ?, NULL, 'New', 'storefront', 'WhatsApp Checkout', 'Customer generated WhatsApp order summary.', ?)`
      ).run(historyId, orderId, now);

      const insertItem = db.prepare(
        `INSERT INTO order_items (id, order_id, product_id, variant_id, product_name, variant_label, sku, quantity, unit_price)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const item of orderItems) {
        insertItem.run(
          item.id,
          item.orderId,
          item.productId,
          item.variantId,
          item.productName,
          item.variantLabel,
          item.sku,
          item.quantity,
          item.unitPrice
        );
      }

      const order: Order = {
        id: orderId,
        orderNumber,
        customerId: customer.id,
        status: "New",
        subtotal,
        discountAmount,
        deliveryFee,
        totalAmount,
        paymentMethod: "WhatsApp Manual",
        paymentStatus: "Unpaid",
        promotionCode: appliedCode,
        assignedStaffId: "adm-staff",
        internalNotes,
        whatsappHandoffAt: now,
        statusHistory: [
          {
            id: historyId,
            fromStatus: null,
            toStatus: "New",
            actorId: "storefront",
            actorName: "WhatsApp Checkout",
            note: "Customer generated WhatsApp order summary.",
            timestamp: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      const storeContent = getStoreContentFromDb(db);
      const formattedMessage = buildFormattedWhatsAppMessage({
        orderNumber: order.orderNumber,
        customerName: customer.name,
        phone: customer.phone,
        deliveryAddress: customer.deliveryAddress,
        city: customer.city,
        orderNotes,
        items: orderItems,
        subtotal: order.subtotal,
        discountAmount: order.discountAmount,
        promotionCode: order.promotionCode,
        deliveryFee: order.deliveryFee,
        totalAmount: order.totalAmount,
      });

      return {
        order,
        items: orderItems,
        customer,
        whatsappPhone: storeContent.whatsappOrderNumber,
        formattedMessage,
        whatsappUrl: formatWaMeLink(
          storeContent.whatsappOrderNumber,
          formattedMessage
        ),
      };
    })();

    return NextResponse.json(receipt, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not process checkout.",
      },
      { status: 400 }
    );
  }
}

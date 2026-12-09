import { NextRequest, NextResponse } from "next/server";
import {
  buildFormattedWhatsAppMessage,
  calculateDeliveryFee,
  formatWaMeLink,
  getEffectiveUnitPrice,
} from "@/lib/storefrontHelpers";
import { generateServerId, mutateDb } from "@/server/db";
import { checkRateLimit, getClientIp } from "@/server/rateLimit";
import {
  Customer,
  metersForOption,
  Order,
  OrderItem,
  Product,
  purchaseOptionLabel,
  PurchaseOption,
} from "@/types/domain";

interface CheckoutItemInput {
  productId: string;
  colorName?: string;
  colorHex?: string;
  purchaseOption?: PurchaseOption;
  quantity: number;
}

interface CheckoutBody {
  customerName?: string;
  phone?: string;
  deliveryAddress?: string;
  city?: string;
  orderNotes?: string;
  promotionCode?: string;
  items?: CheckoutItemInput[];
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

  const now = new Date().toISOString();

  try {
    const receipt = await mutateDb((db) => {
      const orderId = generateServerId("ord");
      const orderNumber = `ALB-2026-${1009 + db.orders.length}`;

      // Aggregate required meters per product across all cart lines so a
      // customer cannot split one product across colors/options to bypass
      // the stock check.
      const metersNeededByProduct = new Map<string, number>();
      const validatedLines: Array<{
        product: Product;
        colorName?: string;
        colorHex?: string;
        purchaseOption: PurchaseOption;
        quantity: number;
        meters: number;
        unitPrice: number;
      }> = [];

      for (const reqItem of reqItems) {
        const product = db.products.find(
          (p) =>
            p.id === reqItem.productId &&
            p.status === "published" &&
            p.visibility === "visible"
        );
        if (!product) {
          throw new Error("One of the selected items is no longer available.");
        }

        const purchaseOption: PurchaseOption =
          reqItem.purchaseOption === "suit_waistcoat"
            ? "suit_waistcoat"
            : "suit";
        if (
          purchaseOption === "suit_waistcoat" &&
          !product.waistcoatEnabled
        ) {
          throw new Error(
            `${product.name} does not offer the waistcoat option.`
          );
        }

        const qty = Math.floor(Number(reqItem.quantity));
        if (!Number.isFinite(qty) || qty < 1) {
          throw new Error(`Invalid quantity for ${product.name}.`);
        }

        const colorName = reqItem.colorName?.trim() || undefined;
        const colorHex = reqItem.colorHex?.trim() || undefined;
        if (product.colors.length > 0) {
          const match = product.colors.find(
            (c) => c.name.toLowerCase() === colorName?.toLowerCase()
          );
          if (!match) {
            throw new Error(`Please choose a color for ${product.name}.`);
          }
        }

        const metersPerUnit = metersForOption(purchaseOption);
        const meters = qty * metersPerUnit;
        metersNeededByProduct.set(
          product.id,
          (metersNeededByProduct.get(product.id) ?? 0) + meters
        );

        validatedLines.push({
          product,
          colorName,
          colorHex,
          purchaseOption,
          quantity: qty,
          meters,
          unitPrice: getEffectiveUnitPrice(product),
        });
      }

      // Stock check + decrement (meters), never allowing negative stock.
      const decremented: Array<{ product: Product; meters: number }> = [];
      for (const [productId, metersNeeded] of metersNeededByProduct) {
        const pIdx = db.products.findIndex((p) => p.id === productId);
        const product = db.products[pIdx];
        if (product.stockMeters < metersNeeded) {
          throw new Error(
            `Insufficient fabric for ${product.name}. ${metersNeeded}m required but only ${product.stockMeters}m available.`
          );
        }
        db.products[pIdx] = {
          ...product,
          stockMeters: product.stockMeters - metersNeeded,
        };
        decremented.push({ product, meters: metersNeeded });
      }

      let subtotal = 0;
      const orderItems: OrderItem[] = validatedLines.map((line) => {
        subtotal += line.unitPrice * line.quantity;
        const optionLabel = purchaseOptionLabel(line.purchaseOption);
        const itemLabel = line.colorName
          ? `${line.colorName} · ${optionLabel}`
          : optionLabel;
        return {
          id: generateServerId("oi"),
          orderId,
          productId: line.product.id,
          productName: line.product.name,
          itemLabel,
          sku: line.product.sku,
          colorName: line.colorName,
          colorHex: line.colorHex,
          purchaseOption: line.purchaseOption,
          quantity: line.quantity,
          meters: line.meters,
          unitPrice: line.unitPrice,
        };
      });

      let discountAmount = 0;
      let appliedCode: string | undefined;
      if (body.promotionCode?.trim()) {
        const code = body.promotionCode.trim().toUpperCase();
        const promoIdx = db.promotions.findIndex(
          (p) => p.code.toUpperCase() === code
        );
        if (promoIdx !== -1) {
          const promo = db.promotions[promoIdx];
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
            db.promotions[promoIdx] = {
              ...promo,
              usageCount: promo.usageCount + 1,
            };
          }
        }
      }

      const deliveryFee = calculateDeliveryFee(subtotal - discountAmount);
      const totalAmount = Math.max(0, subtotal - discountAmount + deliveryFee);

      const normalizedPhone = phone.replace(/\s+/g, "");
      const custIdx = db.customers.findIndex(
        (c) => c.phone.replace(/\s+/g, "") === normalizedPhone
      );

      let customer: Customer;
      if (custIdx !== -1) {
        customer = {
          ...db.customers[custIdx],
          name: customerName,
          phone,
          deliveryAddress,
          city,
        };
        db.customers[custIdx] = customer;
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
        db.customers.unshift(customer);
      }

      const internalNotes = orderNotes
        ? `Customer checkout note: ${orderNotes}`
        : "Submitted from customer storefront WhatsApp checkout.";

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
        internalNotes,
        whatsappHandoffAt: now,
        statusHistory: [
          {
            id: generateServerId("sh"),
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

      db.orders.unshift(order);
      db.orderItems.push(...orderItems);

      for (const { product, meters } of decremented) {
        db.inventoryMovements.unshift({
          id: generateServerId("mov"),
          productId: product.id,
          quantityChange: -meters,
          reason: "Order Placed",
          actorId: "storefront",
          actorName: "WhatsApp Checkout",
          note: `${orderNumber} placed`,
          timestamp: now,
        });
      }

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
        whatsappPhone: db.storeContent.whatsappOrderNumber,
        formattedMessage,
        whatsappUrl: formatWaMeLink(
          db.storeContent.whatsappOrderNumber,
          formattedMessage
        ),
      };
    });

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

import { formatCurrency } from "@/lib/format";
import { Product, ProductVariant } from "@/types/domain";

export const FREE_SHIPPING_THRESHOLD = 10000;
export const STANDARD_DELIVERY_FEE = 250;

export function getEffectiveUnitPrice(
  product: Pick<Product, "basePrice" | "salePrice">,
  variant?: Pick<ProductVariant, "priceOverride">
): number {
  if (variant?.priceOverride && variant.priceOverride > 0) {
    return variant.priceOverride;
  }
  if (product.salePrice && product.salePrice > 0) {
    return product.salePrice;
  }
  return product.basePrice;
}

export function calculateDeliveryFee(subtotalAfterDiscount: number): number {
  if (subtotalAfterDiscount <= 0) return 0;
  return subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD
    ? 0
    : STANDARD_DELIVERY_FEE;
}

export function buildFormattedWhatsAppMessage(params: {
  orderNumber: string;
  customerName: string;
  phone: string;
  deliveryAddress: string;
  city: string;
  orderNotes?: string;
  items: Array<{
    productName: string;
    variantLabel: string;
    sku: string;
    quantity: number;
    unitPrice: number;
  }>;
  subtotal: number;
  discountAmount: number;
  promotionCode?: string;
  deliveryFee: number;
  totalAmount: number;
}): string {
  const lines: string[] = [
    `*Albarakah Textile — New Order Request*`,
    `Order Ref: *${params.orderNumber}*`,
    ``,
    `*Items:*`,
    ...params.items.map(
      (item, idx) =>
        `${idx + 1}. ${item.productName} (${item.variantLabel}) [${item.sku}] × ${item.quantity} = ${formatCurrency(item.quantity * item.unitPrice)}`
    ),
    ``,
    `Subtotal: ${formatCurrency(params.subtotal)}`,
  ];

  if (params.discountAmount > 0) {
    lines.push(
      `Discount${params.promotionCode ? ` (${params.promotionCode})` : ""}: -${formatCurrency(params.discountAmount)}`
    );
  }

  lines.push(
    `Estimated Delivery: ${params.deliveryFee === 0 ? "Free" : formatCurrency(params.deliveryFee)}`,
    `*Estimated Total: ${formatCurrency(params.totalAmount)}*`,
    ``,
    `*Customer & Delivery Details:*`,
    `Name: ${params.customerName}`,
    `Phone: ${params.phone}`,
    `City: ${params.city}`,
    `Address: ${params.deliveryAddress}`
  );

  if (params.orderNotes?.trim()) {
    lines.push(`Notes: ${params.orderNotes.trim()}`);
  }

  lines.push(
    ``,
    `Please confirm variant availability and final delivery schedule.`
  );

  return lines.join("\n");
}

export function formatWaMeLink(rawPhone: string, message: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

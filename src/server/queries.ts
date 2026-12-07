import type Database from "better-sqlite3";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import {
  AdminRole,
  AdminUser,
  Category,
  Customer,
  InventoryMovement,
  Order,
  OrderItem,
  OrderStatus,
  OrderStatusHistoryEntry,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductImage,
  ProductStatus,
  ProductVariant,
  Promotion,
  StoreBanner,
  StoreContent,
  StoreFaqItem,
} from "@/types/domain";
import type { ProductWithVariants } from "@/services/catalogService";

export function mapCategoryRow(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description ?? ""),
    displayOrder: Number(row.display_order),
    kind: row.kind as Category["kind"],
  };
}

export function mapProductRow(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
    name: String(row.name),
    sku: String(row.sku),
    description: String(row.description ?? ""),
    categoryId: String(row.category_id),
    collectionIds: JSON.parse(String(row.collection_ids_json ?? "[]")) as string[],
    basePrice: Number(row.base_price),
    salePrice:
      row.sale_price !== null && row.sale_price !== undefined
        ? Number(row.sale_price)
        : undefined,
    status: row.status as ProductStatus,
    visibility: row.visibility as "visible" | "hidden",
    isFeatured: Boolean(row.is_featured),
    images: JSON.parse(String(row.images_json ?? "[]")) as ProductImage[],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapVariantRow(row: Record<string, unknown>): ProductVariant {
  return {
    id: String(row.id),
    productId: String(row.product_id),
    sku: String(row.sku),
    size: String(row.size),
    color: String(row.color),
    colorHex: row.color_hex ? String(row.color_hex) : undefined,
    priceOverride:
      row.price_override !== null && row.price_override !== undefined
        ? Number(row.price_override)
        : undefined,
    availableQuantity: Number(row.available_quantity),
    lowStockThreshold: Number(row.low_stock_threshold),
  };
}

export function mapCustomerRow(row: Record<string, unknown>): Customer {
  return {
    id: String(row.id),
    name: String(row.name),
    phone: String(row.phone),
    email: row.email ? String(row.email) : undefined,
    deliveryAddress: String(row.delivery_address),
    city: String(row.city),
    notes: String(row.notes ?? ""),
    createdAt: String(row.created_at),
  };
}

export function mapOrderRow(
  row: Record<string, unknown>,
  history: OrderStatusHistoryEntry[]
): Order {
  return {
    id: String(row.id),
    orderNumber: String(row.order_number),
    customerId: String(row.customer_id),
    status: row.status as OrderStatus,
    subtotal: Number(row.subtotal),
    discountAmount: Number(row.discount_amount),
    deliveryFee: Number(row.delivery_fee),
    totalAmount: Number(row.total_amount),
    paymentMethod: row.payment_method as PaymentMethod,
    paymentStatus: row.payment_status as PaymentStatus,
    trackingReference: row.tracking_reference
      ? String(row.tracking_reference)
      : undefined,
    promotionCode: row.promotion_code ? String(row.promotion_code) : undefined,
    assignedStaffId: row.assigned_staff_id
      ? String(row.assigned_staff_id)
      : undefined,
    internalNotes: String(row.internal_notes ?? ""),
    cancellationOrReturnReason: row.cancellation_or_return_reason
      ? String(row.cancellation_or_return_reason)
      : undefined,
    whatsappHandoffAt: row.whatsapp_handoff_at
      ? String(row.whatsapp_handoff_at)
      : undefined,
    statusHistory: history,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapOrderItemRow(row: Record<string, unknown>): OrderItem {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    productId: String(row.product_id),
    variantId: String(row.variant_id),
    productName: String(row.product_name),
    variantLabel: String(row.variant_label),
    sku: String(row.sku),
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
  };
}

export function mapMovementRow(row: Record<string, unknown>): InventoryMovement {
  return {
    id: String(row.id),
    variantId: String(row.variant_id),
    quantityChange: Number(row.quantity_change),
    reason: row.reason as InventoryMovement["reason"],
    actorId: String(row.actor_id),
    actorName: String(row.actor_name),
    note: row.note ? String(row.note) : undefined,
    timestamp: String(row.timestamp),
  };
}

export function mapPromotionRow(row: Record<string, unknown>): Promotion {
  return {
    id: String(row.id),
    code: String(row.code),
    description: String(row.description ?? ""),
    discountType: row.discount_type as Promotion["discountType"],
    discountValue: Number(row.discount_value),
    minOrderAmount:
      row.min_order_amount !== null && row.min_order_amount !== undefined
        ? Number(row.min_order_amount)
        : undefined,
    validFrom: String(row.valid_from),
    validTo: String(row.valid_to),
    usageLimit: Number(row.usage_limit),
    usageCount: Number(row.usage_count),
    isActive: Boolean(row.is_active),
  };
}

export function mapAdminUserRow(row: Record<string, unknown>): AdminUser {
  const role = row.role as AdminRole;
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role,
    permissions: ROLE_DEFINITIONS[role].permissions,
    status: row.status as AdminUser["status"],
    lastActiveAt: String(row.last_active_at),
  };
}

export function getStoreContentFromDb(db: Database.Database): StoreContent {
  const row = db
    .prepare("SELECT * FROM store_content WHERE id = 'default'")
    .get() as Record<string, unknown>;
  return {
    banners: JSON.parse(String(row.banners_json ?? "[]")) as StoreBanner[],
    shippingInfo: String(row.shipping_info ?? ""),
    returnPolicy: String(row.return_policy ?? ""),
    contactPhone: String(row.contact_phone ?? ""),
    whatsappOrderNumber: String(row.whatsapp_order_number ?? ""),
    contactEmail: String(row.contact_email ?? ""),
    storeAddress: String(row.store_address ?? ""),
    faqs: JSON.parse(String(row.faqs_json ?? "[]")) as StoreFaqItem[],
  };
}

export function listProductsWithVariantsFromDb(
  db: Database.Database,
  onlyPublishedVisible = false
): ProductWithVariants[] {
  const catRows = db
    .prepare("SELECT * FROM categories ORDER BY display_order ASC")
    .all() as Array<Record<string, unknown>>;
  const catMap = new Map(catRows.map((c) => [String(c.id), String(c.name)]));

  const productQuery = onlyPublishedVisible
    ? "SELECT * FROM products WHERE status = 'published' AND visibility = 'visible' ORDER BY updated_at DESC"
    : "SELECT * FROM products ORDER BY updated_at DESC";
  const prodRows = db.prepare(productQuery).all() as Array<Record<string, unknown>>;
  const varRows = db
    .prepare("SELECT * FROM product_variants")
    .all() as Array<Record<string, unknown>>;

  const variantsByProduct = new Map<string, ProductVariant[]>();
  for (const vr of varRows) {
    const v = mapVariantRow(vr);
    const list = variantsByProduct.get(v.productId) ?? [];
    list.push(v);
    variantsByProduct.set(v.productId, list);
  }

  return prodRows.map((pr) => {
    const p = mapProductRow(pr);
    const variants = variantsByProduct.get(p.id) ?? [];
    const totalStock = variants.reduce((s, v) => s + v.availableQuantity, 0);
    return {
      ...p,
      variants,
      totalStock,
      categoryName: catMap.get(p.categoryId) ?? "Uncategorized",
    };
  });
}

export function loadOrderWithHistory(
  db: Database.Database,
  orderRow: Record<string, unknown>
): Order {
  const histRows = db
    .prepare(
      "SELECT * FROM order_status_history WHERE order_id = ? ORDER BY timestamp ASC"
    )
    .all(String(orderRow.id)) as Array<Record<string, unknown>>;

  const history: OrderStatusHistoryEntry[] = histRows.map((hr) => ({
    id: String(hr.id),
    fromStatus: hr.from_status ? (String(hr.from_status) as OrderStatus) : null,
    toStatus: String(hr.to_status) as OrderStatus,
    actorId: String(hr.actor_id),
    actorName: String(hr.actor_name),
    note: hr.note ? String(hr.note) : undefined,
    timestamp: String(hr.timestamp),
  }));

  return mapOrderRow(orderRow, history);
}

/**
 * Core domain types matching Section 7 (Data Model — Core Entities) of the
 * Albarakah Textile E-Commerce Website Project Plan.
 */

export type ProductStatus = "draft" | "published" | "archived";

export interface ProductImage {
  id: string;
  url: string;
  alt: string;
  isPrimary: boolean;
}

export interface ProductColor {
  id: string;
  name: string;
  hex: string;
}

/** Purchase options measured in fabric meters. */
export type PurchaseOption = "suit" | "suit_waistcoat";

export const SUIT_METERS = 4;
export const SUIT_WAISTCOAT_METERS = 5;

export function metersForOption(option: PurchaseOption): number {
  return option === "suit_waistcoat" ? SUIT_WAISTCOAT_METERS : SUIT_METERS;
}

export function purchaseOptionLabel(option: PurchaseOption): string {
  return option === "suit_waistcoat" ? "Suit with Waistcoat" : "Suit";
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  description: string;
  categoryId: string;
  collectionIds: string[];
  basePrice: number;
  salePrice?: number;
  status: ProductStatus;
  visibility: "visible" | "hidden";
  isFeatured: boolean;
  images: ProductImage[];
  /** Fabric colors available for this product. */
  colors: ProductColor[];
  /** Whether customers may add a waistcoat (5m instead of 4m). */
  waistcoatEnabled: boolean;
  /** Available fabric meters remaining. */
  stockMeters: number;
  /** Total meter capacity used as the base for the low-stock percentage. */
  stockTotalMeters: number;
  /** Low-stock alert threshold as a percentage (0-100) of stockTotalMeters. */
  lowStockThresholdPercent: number;
  createdAt: string;
  updatedAt: string;
}

export type CategoryKind = "category" | "collection";

/** Seasons a category can be tagged with (multi-select). */
export const KNOWN_SEASONS = [
  "Winter",
  "Summer",
  "Spring",
  "Autumn",
  "Festive",
] as const;

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  kind: CategoryKind;
  seasons: string[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  deliveryAddress: string;
  city: string;
  notes: string;
  createdAt: string;
}

export type OrderStatus =
  | "New"
  | "Pending Confirmation"
  | "Confirmed"
  | "Processing"
  | "Dispatched"
  | "Delivered"
  | "Cancelled"
  | "Returned";

export type PaymentMethod =
  | "Cash on Delivery"
  | "Bank Transfer"
  | "WhatsApp Manual";

export type PaymentStatus =
  | "Unpaid"
  | "Pending Verification"
  | "Collected"
  | "Refunded";

export interface OrderStatusHistoryEntry {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  actorId: string;
  actorName: string;
  note?: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  status: OrderStatus;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  trackingReference?: string;
  promotionCode?: string;
  assignedStaffId?: string;
  internalNotes: string;
  cancellationOrReturnReason?: string;
  whatsappHandoffAt?: string;
  statusHistory: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  /** Display label, e.g. "Emerald · Suit with Waistcoat". */
  itemLabel: string;
  sku: string;
  colorName?: string;
  colorHex?: string;
  purchaseOption: PurchaseOption;
  quantity: number;
  /** Fabric meters consumed by this line (quantity × meters per unit). */
  meters: number;
  unitPrice: number;
}

export type InventoryMovementReason =
  | "Stock Received"
  | "Manual Adjustment"
  | "Order Placed"
  | "Order Cancelled"
  | "Return"
  | "Damaged";

export interface InventoryMovement {
  id: string;
  productId: string;
  /** Meter delta (positive = stock in, negative = stock out). */
  quantityChange: number;
  reason: InventoryMovementReason;
  actorId: string;
  actorName: string;
  note?: string;
  timestamp: string;
}

export type AdminRole = "SUPER_ADMIN" | "MANAGER";

export type Permission =
  | "dashboard:view"
  | "catalog:view"
  | "catalog:write"
  | "catalog:publish_archive"
  | "inventory:view"
  | "inventory:adjust"
  | "inventory:thresholds"
  | "orders:view_all"
  | "orders:update_status"
  | "orders:approve"
  | "orders:export"
  | "customers:view_full"
  | "customers:write_notes"
  | "promotions:view"
  | "promotions:write"
  | "reports:export"
  | "staff:manage"
  | "settings:manage";

export type AdminAccountStatus = "active" | "suspended";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions: Permission[];
  status: AdminAccountStatus;
  lastActiveAt: string;
}

export type DiscountType = "percentage" | "fixed";

export interface Promotion {
  id: string;
  code: string;
  description: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderAmount?: number;
  validFrom: string;
  validTo: string;
  usageLimit: number;
  usageCount: number;
  isActive: boolean;
}

export interface StoreBanner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetSlug: string;
  isActive: boolean;
}

export interface StoreFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface StoreContent {
  banners: StoreBanner[];
  shippingInfo: string;
  returnPolicy: string;
  contactPhone: string;
  whatsappOrderNumber: string;
  contactEmail: string;
  storeAddress: string;
  faqs: StoreFaqItem[];
}

export type DateRangePreset =
  | "today"
  | "last_7_days"
  | "last_30_days"
  | "this_month"
  | "custom";

export interface DateRangeFilter {
  preset: DateRangePreset;
  startDate?: string;
  endDate?: string;
}

export interface ActivityEvent {
  id: string;
  kind: "order" | "inventory" | "catalog" | "promotion";
  title: string;
  detail: string;
  actorName: string;
  timestamp: string;
}

export interface DashboardMetrics {
  grossSales: number;
  netSales: number;
  discountsTotal: number;
  refundsTotal: number;
  deliveryFeesTotal: number;
  qualifyingOrderCount: number;
  averageOrderValue: number;
  orderCountsByStatus: Record<OrderStatus, number>;
  orderValueByStatus: Record<OrderStatus, number>;
  activeProductCount: number;
  publishedProductCount: number;
  outOfStockProductCount: number;
  lowStockProductCount: number;
  lowStockProducts: Array<{
    productId: string;
    sku: string;
    productName: string;
    stockMeters: number;
    thresholdMeters: number;
  }>;
  topProductsByUnits: Array<{
    productId: string;
    name: string;
    unitsSold: number;
    revenue: number;
  }>;
  topProductsByRevenue: Array<{
    productId: string;
    name: string;
    unitsSold: number;
    revenue: number;
  }>;
  salesTrend: Array<{
    dateLabel: string;
    isoDate: string;
    netSales: number;
    orders: number;
  }>;
  categoryBreakdown: Array<{
    categoryName: string;
    revenue: number;
    units: number;
  }>;
  recentActivity: ActivityEvent[];
}

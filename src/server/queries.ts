import { maskAddress, maskPhoneNumber } from "@/lib/format";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import type { StorefrontProduct } from "@/services/catalogService";
import type { OrderDetailView, OrderSummaryView } from "@/services/orderService";
import { AdminUser, Customer, Order } from "@/types/domain";
import type { PersistedAdminUser, PersistedDatabaseSnapshot } from "./db";

export function sanitizeAdminUser(u: PersistedAdminUser): AdminUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    permissions: ROLE_DEFINITIONS[u.role].permissions,
    status: u.status,
    lastActiveAt: u.lastActiveAt,
  };
}

export function listStoreProducts(
  snapshot: PersistedDatabaseSnapshot,
  onlyPublishedVisible = false
): StorefrontProduct[] {
  const catMap = new Map(snapshot.categories.map((c) => [c.id, c.name]));

  const filtered = onlyPublishedVisible
    ? snapshot.products.filter(
        (p) => p.status === "published" && p.visibility === "visible"
      )
    : snapshot.products;

  return [...filtered]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((product) => ({
      ...product,
      categoryName: catMap.get(product.categoryId) ?? "Uncategorized",
    }));
}

/** Low-stock helpers shared by storefront warnings and admin dashboards. */
export function productLowStockThresholdMeters(product: {
  stockTotalMeters: number;
  lowStockThresholdPercent: number;
}): number {
  return (product.stockTotalMeters * product.lowStockThresholdPercent) / 100;
}

export function isProductLowStock(product: {
  stockMeters: number;
  stockTotalMeters: number;
  lowStockThresholdPercent: number;
}): boolean {
  if (product.stockMeters <= 0) return false;
  return (
    product.stockMeters <= productLowStockThresholdMeters(product)
  );
}

export function buildCustomerView(
  customer: Customer | undefined,
  canViewFull: boolean
) {
  if (!customer) {
    return {
      id: "unknown",
      name: "Unknown Customer",
      phone: "—",
      deliveryAddress: "—",
      city: "—",
      isMasked: !canViewFull,
    };
  }
  if (canViewFull) {
    return {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      deliveryAddress: customer.deliveryAddress,
      city: customer.city,
      isMasked: false,
    };
  }
  return {
    id: customer.id,
    name: customer.name,
    phone: maskPhoneNumber(customer.phone),
    deliveryAddress: maskAddress(customer.deliveryAddress, customer.city),
    city: customer.city,
    isMasked: true,
  };
}

export function buildOrderSummary(
  snapshot: PersistedDatabaseSnapshot,
  order: Order,
  canViewFullCustomer: boolean
): OrderSummaryView {
  const customer = snapshot.customers.find((c) => c.id === order.customerId);
  const items = snapshot.orderItems.filter((i) => i.orderId === order.id);
  const staff = order.assignedStaffId
    ? snapshot.adminUsers.find((a) => a.id === order.assignedStaffId)
    : undefined;

  return {
    ...order,
    customer: buildCustomerView(customer, canViewFullCustomer),
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    assignedStaffName: staff?.name ?? "Unassigned",
  };
}

export function buildOrderDetail(
  snapshot: PersistedDatabaseSnapshot,
  order: Order,
  canViewFullCustomer: boolean
): OrderDetailView {
  const summary = buildOrderSummary(snapshot, order, canViewFullCustomer);
  const items = snapshot.orderItems.filter((i) => i.orderId === order.id);
  return {
    ...summary,
    items,
  };
}

import { maskAddress, maskPhoneNumber } from "@/lib/format";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import type { ProductWithVariants } from "@/services/catalogService";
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

export function listProductsWithVariants(
  snapshot: PersistedDatabaseSnapshot,
  onlyPublishedVisible = false
): ProductWithVariants[] {
  const catMap = new Map(snapshot.categories.map((c) => [c.id, c.name]));

  const filtered = onlyPublishedVisible
    ? snapshot.products.filter(
        (p) => p.status === "published" && p.visibility === "visible"
      )
    : snapshot.products;

  return [...filtered]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((product) => {
      const variants = snapshot.variants.filter(
        (v) => v.productId === product.id
      );
      const totalStock = variants.reduce(
        (sum, v) => sum + v.availableQuantity,
        0
      );
      return {
        ...product,
        variants,
        totalStock,
        categoryName: catMap.get(product.categoryId) ?? "Uncategorized",
      };
    });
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

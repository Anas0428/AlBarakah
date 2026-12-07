import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { getDb } from "@/server/db";
import {
  loadOrderWithHistory,
  mapCategoryRow,
  mapMovementRow,
  mapOrderItemRow,
  mapProductRow,
  mapVariantRow,
} from "@/server/queries";
import {
  ActivityEvent,
  DateRangeFilter,
  DateRangePreset,
  OrderStatus,
} from "@/types/domain";

const ALL_STATUSES: OrderStatus[] = [
  "New",
  "Pending Confirmation",
  "Confirmed",
  "Processing",
  "Dispatched",
  "Delivered",
  "Cancelled",
  "Returned",
];

function resolveDateBounds(filter: DateRangeFilter): { start: Date; end: Date } {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  switch (filter.preset) {
    case "today":
      return { start, end };
    case "last_7_days":
      start.setDate(start.getDate() - 6);
      return { start, end };
    case "last_30_days":
      start.setDate(start.getDate() - 29);
      return { start, end };
    case "this_month":
      start.setDate(1);
      return { start, end };
    case "custom": {
      const customStart = filter.startDate
        ? new Date(`${filter.startDate}T00:00:00`)
        : new Date(start.getTime() - 29 * 86400000);
      const customEnd = filter.endDate
        ? new Date(`${filter.endDate}T23:59:59.999`)
        : end;
      return { start: customStart, end: customEnd };
    }
  }
}

export async function GET(req: NextRequest) {
  const auth = await requireAdmin("dashboard:view");
  if (!auth.ok) return auth.response;

  const sp = req.nextUrl.searchParams;
  const preset = (sp.get("preset") as DateRangePreset | null) ?? "last_30_days";
  const filter: DateRangeFilter = {
    preset,
    startDate: sp.get("startDate") ?? undefined,
    endDate: sp.get("endDate") ?? undefined,
  };

  const { start, end } = resolveDateBounds(filter);
  const db = getDb();

  const orderRows = db
    .prepare("SELECT * FROM orders")
    .all() as Array<Record<string, unknown>>;
  const orders = orderRows.map((r) => loadOrderWithHistory(db, r));

  const orderItems = (
    db
      .prepare("SELECT * FROM order_items")
      .all() as Array<Record<string, unknown>>
  ).map(mapOrderItemRow);

  const products = (
    db.prepare("SELECT * FROM products").all() as Array<Record<string, unknown>>
  ).map(mapProductRow);
  const variants = (
    db
      .prepare("SELECT * FROM product_variants")
      .all() as Array<Record<string, unknown>>
  ).map(mapVariantRow);
  const categories = (
    db
      .prepare("SELECT * FROM categories")
      .all() as Array<Record<string, unknown>>
  ).map(mapCategoryRow);
  const movements = (
    db
      .prepare("SELECT * FROM inventory_movements")
      .all() as Array<Record<string, unknown>>
  ).map(mapMovementRow);

  const ordersInRange = orders.filter((o) => {
    const created = new Date(o.createdAt);
    return created >= start && created <= end;
  });

  const orderCountsByStatus = ALL_STATUSES.reduce((acc, s) => {
    acc[s] = 0;
    return acc;
  }, {} as Record<OrderStatus, number>);

  const orderValueByStatus = ALL_STATUSES.reduce((acc, s) => {
    acc[s] = 0;
    return acc;
  }, {} as Record<OrderStatus, number>);

  for (const order of ordersInRange) {
    orderCountsByStatus[order.status] += 1;
    orderValueByStatus[order.status] += order.totalAmount;
  }

  const qualifyingOrders = ordersInRange.filter(
    (o) => o.status !== "Cancelled" && o.status !== "Returned" && o.status !== "New"
  );
  const returnedOrders = ordersInRange.filter((o) => o.status === "Returned");

  const grossSales = qualifyingOrders.reduce((s, o) => s + o.subtotal, 0);
  const discountsTotal = qualifyingOrders.reduce(
    (s, o) => s + o.discountAmount,
    0
  );
  const refundsTotal = returnedOrders.reduce(
    (s, o) => s + (o.subtotal - o.discountAmount),
    0
  );
  const deliveryFeesTotal = qualifyingOrders.reduce(
    (s, o) => s + o.deliveryFee,
    0
  );
  const netSales = Math.max(0, grossSales - discountsTotal - refundsTotal);
  const qualifyingOrderCount = qualifyingOrders.length;
  const averageOrderValue =
    qualifyingOrderCount > 0 ? netSales / qualifyingOrderCount : 0;

  const activeProductCount = products.filter((p) => p.status !== "archived").length;
  const publishedProductCount = products.filter(
    (p) => p.status === "published"
  ).length;
  const outOfStockVariantCount = variants.filter(
    (v) => v.availableQuantity <= 0
  ).length;
  const lowStockVariantCount = variants.filter(
    (v) => v.availableQuantity > 0 && v.availableQuantity <= v.lowStockThreshold
  ).length;

  const qualifyingOrderIds = new Set(qualifyingOrders.map((o) => o.id));
  const productMap = new Map(products.map((p) => [p.id, p]));
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const productAgg = new Map<
    string,
    { productId: string; name: string; unitsSold: number; revenue: number }
  >();
  const categoryAgg = new Map<
    string,
    { categoryName: string; revenue: number; units: number }
  >();

  for (const item of orderItems) {
    if (!qualifyingOrderIds.has(item.orderId)) continue;
    const lineRevenue = item.quantity * item.unitPrice;
    const prod = productMap.get(item.productId);

    const existingProd = productAgg.get(item.productId) ?? {
      productId: item.productId,
      name: prod?.name ?? item.productName,
      unitsSold: 0,
      revenue: 0,
    };
    existingProd.unitsSold += item.quantity;
    existingProd.revenue += lineRevenue;
    productAgg.set(item.productId, existingProd);

    const catName = prod
      ? (categoryMap.get(prod.categoryId) ?? "Uncategorized")
      : "Uncategorized";
    const existingCat = categoryAgg.get(catName) ?? {
      categoryName: catName,
      revenue: 0,
      units: 0,
    };
    existingCat.revenue += lineRevenue;
    existingCat.units += item.quantity;
    categoryAgg.set(catName, existingCat);
  }

  const productRows = Array.from(productAgg.values());
  const topProductsByUnits = [...productRows]
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, 5);
  const topProductsByRevenue = [...productRows]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);
  const categoryBreakdown = Array.from(categoryAgg.values()).sort(
    (a, b) => b.revenue - a.revenue
  );

  const trendMap = new Map<
    string,
    { dateLabel: string; isoDate: string; netSales: number; orders: number }
  >();
  const daySpan = Math.max(
    1,
    Math.min(31, Math.ceil((end.getTime() - start.getTime()) / 86400000))
  );
  for (let i = daySpan - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(end.getDate() - i);
    const isoDate = d.toISOString().slice(0, 10);
    const dateLabel = d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
    });
    trendMap.set(isoDate, { dateLabel, isoDate, netSales: 0, orders: 0 });
  }

  for (const order of qualifyingOrders) {
    const isoDate = order.createdAt.slice(0, 10);
    const bucket = trendMap.get(isoDate);
    if (bucket) {
      bucket.netSales += order.subtotal - order.discountAmount;
      bucket.orders += 1;
    }
  }

  const orderEvents: ActivityEvent[] = orders.flatMap((order) => {
    const latest = order.statusHistory[order.statusHistory.length - 1];
    if (!latest) return [];
    return [
      {
        id: `act-ord-${order.id}-${latest.id}`,
        kind: "order",
        title: `${order.orderNumber} → ${order.status}`,
        detail: latest.note || `Order status updated to ${order.status}`,
        actorName: latest.actorName,
        timestamp: latest.timestamp,
      },
    ];
  });

  const varMap = new Map(variants.map((v) => [v.id, v]));
  const inventoryEvents: ActivityEvent[] = movements.map((mov) => {
    const variant = varMap.get(mov.variantId);
    const sign = mov.quantityChange > 0 ? "+" : "";
    return {
      id: `act-inv-${mov.id}`,
      kind: "inventory",
      title: `${variant?.sku ?? "Variant"} (${sign}${mov.quantityChange})`,
      detail: `${mov.reason}${mov.note ? ` — ${mov.note}` : ""}`,
      actorName: mov.actorName,
      timestamp: mov.timestamp,
    };
  });

  const recentActivity = [...orderEvents, ...inventoryEvents]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 8);

  return NextResponse.json({
    grossSales,
    netSales,
    discountsTotal,
    refundsTotal,
    deliveryFeesTotal,
    qualifyingOrderCount,
    averageOrderValue,
    orderCountsByStatus,
    orderValueByStatus,
    activeProductCount,
    publishedProductCount,
    outOfStockVariantCount,
    lowStockVariantCount,
    topProductsByUnits,
    topProductsByRevenue,
    salesTrend: Array.from(trendMap.values()),
    categoryBreakdown,
    recentActivity,
  });
}

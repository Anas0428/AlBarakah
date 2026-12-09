"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  Download,
  PackageCheck,
  Receipt,
  TrendingUp,
} from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { exportToCsv, formatCurrency, formatDateTime } from "@/lib/format";
import { getPortalPrefix } from "@/lib/permissions";
import { analyticsService } from "@/services/analyticsService";
import { inventoryService, ProductInventoryRow } from "@/services/inventoryService";
import {
  DashboardMetrics,
  DateRangeFilter,
  DateRangePreset,
  OrderStatus,
} from "@/types/domain";
import { Badge, Card, PageHeader, StatCard } from "@/components/ui/Primitives";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";

const PRESET_OPTIONS: Array<{ value: DateRangePreset; label: string }> = [
  { value: "today", label: "Today" },
  { value: "last_7_days", label: "Last 7 Days" },
  { value: "last_30_days", label: "Last 30 Days" },
  { value: "this_month", label: "This Month" },
  { value: "custom", label: "Custom Range" },
];

const STATUS_DISPLAY_ORDER: OrderStatus[] = [
  "New",
  "Pending Confirmation",
  "Confirmed",
  "Processing",
  "Dispatched",
  "Delivered",
  "Cancelled",
  "Returned",
];

export default function DashboardScreen() {
  const pathname = usePathname();
  const portalPrefix = getPortalPrefix(pathname);
  const { can, dataVersion, notify } = useAdminAuth();
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>({
    preset: "last_30_days",
  });
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [lowStockProducts, setLowStockProducts] = useState<
    ProductInventoryRow[]
  >([]);
  const [topRankMode, setTopRankMode] = useState<"units" | "revenue">("revenue");

  useEffect(() => {
    if (!can("dashboard:view")) return;
    let active = true;
    Promise.all([
      analyticsService.getDashboardMetrics(dateFilter),
      inventoryService.listProductInventory(),
    ]).then(([m, products]) => {
      if (!active) return;
      setMetrics(m);
      setLowStockProducts(
        products.filter((p) => p.stockState !== "in_stock").slice(0, 6)
      );
    });
    return () => {
      active = false;
    };
  }, [can, dateFilter, dataVersion]);

  const handleExportSalesCsv = () => {
    if (!metrics) return;
    exportToCsv(
      `albarakah-sales-summary-${dateFilter.preset}.csv`,
      ["Metric", "Value"],
      [
        ["Reporting Window", dateFilter.preset],
        ["Gross Sales (PKR)", metrics.grossSales],
        ["Discounts (PKR)", metrics.discountsTotal],
        ["Refunds / Returns (PKR)", metrics.refundsTotal],
        ["Net Sales (PKR)", metrics.netSales],
        ["Delivery Fees Collected Separately (PKR)", metrics.deliveryFeesTotal],
        ["Qualifying Orders", metrics.qualifyingOrderCount],
        ["Average Order Value (PKR)", Math.round(metrics.averageOrderValue)],
        ...STATUS_DISPLAY_ORDER.map((status) => [
          `Orders - ${status}`,
          metrics.orderCountsByStatus[status],
        ]),
      ]
    );
    notify("Sales summary exported to CSV.");
  };

  if (!metrics) {
    return (
      <div className="space-y-4">
        <div className="h-12 w-72 animate-pulse rounded-xl bg-stone-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 animate-pulse rounded-xl bg-stone-200"
            />
          ))}
        </div>
      </div>
    );
  }

  const maxTrendSales = Math.max(
    1,
    ...metrics.salesTrend.map((d) => d.netSales)
  );
  const topList =
    topRankMode === "units"
      ? metrics.topProductsByUnits
      : metrics.topProductsByRevenue;

  const pendingActionCount =
    metrics.orderCountsByStatus["New"] +
    metrics.orderCountsByStatus["Pending Confirmation"];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Store Dashboard"
        description="Business performance, order workload, stock indicators, and recent store activity."
        actions={
          can("reports:export") ? (
            <button
              type="button"
              onClick={handleExportSalesCsv}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 shadow-2xs transition hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-emerald-700 sm:min-h-0"
            >
              <Download className="h-4 w-4 text-emerald-700" />
              Export Sales CSV
            </button>
          ) : null
        }
      />

      {/* Date Range Filters (Section 4) */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Dashboard reporting date range"
          >
            {PRESET_OPTIONS.map((opt) => {
              const selected = dateFilter.preset === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setDateFilter((prev) => ({
                      ...prev,
                      preset: opt.value,
                    }))
                  }
                  aria-pressed={selected}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                    selected
                      ? "bg-emerald-800 text-white shadow-2xs"
                      : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {dateFilter.preset === "custom" ? (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-stone-600">
                <span>From</span>
                <input
                  type="date"
                  value={dateFilter.startDate ?? ""}
                  onChange={(e) =>
                    setDateFilter((prev) => ({
                      ...prev,
                      startDate: e.target.value,
                    }))
                  }
                  className="rounded-lg border border-stone-300 px-2 py-1 text-xs text-stone-800"
                />
              </label>
              <label className="flex items-center gap-1.5 text-xs text-stone-600">
                <span>To</span>
                <input
                  type="date"
                  value={dateFilter.endDate ?? ""}
                  onChange={(e) =>
                    setDateFilter((prev) => ({
                      ...prev,
                      endDate: e.target.value,
                    }))
                  }
                  className="rounded-lg border border-stone-300 px-2 py-1 text-xs text-stone-800"
                />
              </label>
            </div>
          ) : (
            <p className="text-xs text-stone-500">
              Cancelled &amp; unconfirmed WhatsApp clicks excluded from sales totals.
            </p>
          )}
        </div>
      </Card>

      {/* Primary KPI Cards (Section 3.1 & 4.1) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Net Sales"
          value={formatCurrency(metrics.netSales)}
          subtext={`Gross ${formatCurrency(metrics.grossSales)} · Discounts ${formatCurrency(metrics.discountsTotal)} · Delivery ${formatCurrency(metrics.deliveryFeesTotal)}`}
          icon={<TrendingUp className="h-4 w-4 text-emerald-700" />}
          tone="success"
        />
        <StatCard
          label="Qualifying Orders"
          value={metrics.qualifyingOrderCount}
          subtext={`${pendingActionCount} awaiting confirmation · ${metrics.orderCountsByStatus.Dispatched} dispatched`}
          icon={<PackageCheck className="h-4 w-4 text-indigo-600" />}
        />
        <StatCard
          label="Average Order Value"
          value={formatCurrency(metrics.averageOrderValue)}
          subtext={
            metrics.refundsTotal > 0
              ? `Returns deducted: ${formatCurrency(metrics.refundsTotal)}`
              : "Net item sales / qualifying orders"
          }
          icon={<Receipt className="h-4 w-4 text-stone-500" />}
        />
        <StatCard
          label="Products & Stock"
          value={`${metrics.publishedProductCount} / ${metrics.activeProductCount}`}
          subtext={`${metrics.lowStockProductCount} low-stock · ${metrics.outOfStockProductCount} out-of-stock products`}
          icon={<Boxes className="h-4 w-4 text-amber-600" />}
          tone={
            metrics.outOfStockProductCount + metrics.lowStockProductCount > 0
              ? "warning"
              : "default"
          }
        />
      </div>

      {/* Order Status Breakdown + Sales Trend Chart */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="min-w-0 p-5 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-stone-900">
                Sales Trend
              </h2>
              <p className="text-xs text-stone-500">
                Daily net item sales across the selected reporting window
              </p>
            </div>
            <Badge tone="emerald">
              {metrics.qualifyingOrderCount} qualifying orders
            </Badge>
          </div>

          <div
            className="mt-5 flex h-52 items-end gap-1.5 overflow-x-auto pb-2"
            role="img"
            aria-label="Daily net sales bar chart"
          >
            {metrics.salesTrend.map((point) => {
              const heightPct =
                point.netSales > 0
                  ? Math.max(10, Math.round((point.netSales / maxTrendSales) * 100))
                  : 4;
              return (
                <div
                  key={point.isoDate}
                  className="group flex min-w-[22px] flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <div className="relative flex h-40 w-full items-end justify-center">
                    <div
                      title={`${point.dateLabel}: ${formatCurrency(point.netSales)} (${point.orders} orders)`}
                      style={{ height: `${heightPct}%` }}
                      className={`w-full max-w-[28px] rounded-t-md transition-all ${
                        point.netSales > 0
                          ? "bg-emerald-700 group-hover:bg-emerald-600"
                          : "bg-stone-200"
                      }`}
                    />
                  </div>
                  <span className="text-[10px] text-stone-500">
                    {point.dateLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="min-w-0 p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-stone-900">
                Order Statuses
              </h2>
              <p className="text-xs text-stone-500">
                Counts &amp; value in selected period
              </p>
            </div>
            <Link
              href={`${portalPrefix}/orders`}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
            >
              View Orders <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 divide-y divide-stone-100">
            {STATUS_DISPLAY_ORDER.map((status) => (
              <div
                key={status}
                className="flex items-center justify-between py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <OrderStatusBadge status={status} />
                </div>
                <div className="flex items-center gap-4 tabular-nums">
                  <span className="font-semibold text-stone-900">
                    {metrics.orderCountsByStatus[status]}
                  </span>
                  <span className="w-24 text-right text-stone-500">
                    {formatCurrency(metrics.orderValueByStatus[status])}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Top Products + Category Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-stone-900">
                Top Products
              </h2>
              <p className="text-xs text-stone-500">
                Ranked across qualifying orders in range
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5">
              <button
                type="button"
                onClick={() => setTopRankMode("revenue")}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  topRankMode === "revenue"
                    ? "bg-white text-stone-900 shadow-2xs"
                    : "text-stone-600"
                }`}
              >
                By Sales Value
              </button>
              <button
                type="button"
                onClick={() => setTopRankMode("units")}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  topRankMode === "units"
                    ? "bg-white text-stone-900 shadow-2xs"
                    : "text-stone-600"
                }`}
              >
                By Units Sold
              </button>
            </div>
          </div>

          {topList.length === 0 ? (
            <p className="mt-6 text-center text-sm text-stone-500">
              No qualifying product sales in the selected date window.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {topList.map((item, idx) => (
                <div
                  key={item.productId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-stone-100 bg-stone-50/70 px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-emerald-800">
                      {idx + 1}
                    </span>
                    <span className="truncate text-sm font-medium text-stone-900">
                      {item.name}
                    </span>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <div className="text-sm font-semibold text-stone-900">
                      {formatCurrency(item.revenue)}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      {item.unitsSold} units sold
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="min-w-0 p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-stone-900">
                Sales by Category
              </h2>
              <p className="text-xs text-stone-500">
                Category performance from captured variant line items
              </p>
            </div>
          </div>

          {metrics.categoryBreakdown.length === 0 ? (
            <p className="mt-6 text-center text-sm text-stone-500">
              No category sales recorded in this date range.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {metrics.categoryBreakdown.map((cat) => {
                const maxCatRev = Math.max(
                  1,
                  metrics.categoryBreakdown[0]?.revenue ?? 1
                );
                const pct = Math.round((cat.revenue / maxCatRev) * 100);
                return (
                  <div key={cat.categoryName} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-stone-800">
                        {cat.categoryName}
                      </span>
                      <span className="tabular-nums text-stone-600">
                        {formatCurrency(cat.revenue)} ({cat.units} units)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-emerald-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Low-Stock Alerts & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <h2 className="text-base font-semibold text-stone-900">
                Stock Alerts
              </h2>
            </div>
            <Link
              href={`${portalPrefix}/inventory`}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
            >
              Manage Stock <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 divide-y divide-stone-100">
            {lowStockProducts.length === 0 ? (
              <p className="py-4 text-center text-xs text-stone-500">
                All products are currently above low-stock thresholds.
              </p>
            ) : (
              lowStockProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-stone-900">
                      {product.name}
                    </div>
                    <div className="text-xs text-stone-500">
                      <span className="font-mono">{product.sku}</span> ·{" "}
                      {product.colors.map((c) => c.name).join(", ") || "No colors"}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <Badge
                      tone={
                        product.stockState === "out_of_stock" ? "rose" : "amber"
                      }
                    >
                      {product.stockMeters <= 0
                        ? "Out of Stock"
                        : `${product.stockMeters}m left`}
                    </Badge>
                    <div className="mt-0.5 text-[11px] text-stone-400">
                      Threshold: {product.lowStockThresholdPercent}%
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="min-w-0 p-5">
          <h2 className="text-base font-semibold text-stone-900">
            Recent Activity
          </h2>
          <p className="text-xs text-stone-500">
            Latest orders, stock changes, and staff actions
          </p>

          <div className="mt-4 divide-y divide-stone-100">
            {metrics.recentActivity.map((event) => (
              <div
                key={event.id}
                className="flex items-start justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={event.kind === "order" ? "indigo" : "amber"}
                    >
                      {event.kind === "order" ? "Order" : "Stock"}
                    </Badge>
                    <span className="truncate text-xs font-semibold text-stone-900">
                      {event.title}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-stone-600">
                    {event.detail}
                  </p>
                </div>
                <div className="shrink-0 text-right text-[11px] text-stone-500">
                  <div>{event.actorName}</div>
                  <div>{formatDateTime(event.timestamp)}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

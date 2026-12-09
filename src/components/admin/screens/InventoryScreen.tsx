"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownUp,
  Download,
  History,
  Package,
  Search,
} from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { exportToCsv, formatDateTime } from "@/lib/format";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import {
  inventoryService,
  MovementHistoryRow,
  ProductInventoryRow,
} from "@/services/inventoryService";
import { InventoryMovementReason } from "@/types/domain";
import {
  AccessDenied,
  Badge,
  Card,
  Modal,
  PageHeader,
  StatCard,
} from "@/components/ui/Primitives";

const MANUAL_MOVEMENT_REASONS: InventoryMovementReason[] = [
  "Stock Received",
  "Manual Adjustment",
  "Damaged",
];

export default function InventoryPage() {
  const { currentUser, can, role, dataVersion, bumpDataVersion, notify } =
    useAdminAuth();

  const [activeTab, setActiveTab] = useState<"levels" | "history">("levels");
  const [products, setProducts] = useState<ProductInventoryRow[]>([]);
  const [movements, setMovements] = useState<MovementHistoryRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<
    "all" | "low_stock" | "out_of_stock" | "in_stock"
  >("all");

  // Record Movement Modal
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] =
    useState<ProductInventoryRow | null>(null);
  const [reason, setReason] =
    useState<InventoryMovementReason>("Stock Received");
  const [quantityInput, setQuantityInput] = useState("10");
  const [moveNote, setMoveNote] = useState("");
  const [savingMovement, setSavingMovement] = useState(false);

  // Threshold Modal (percentage of total meters)
  const [thresholdModalOpen, setThresholdModalOpen] = useState(false);
  const [thresholdProduct, setThresholdProduct] =
    useState<ProductInventoryRow | null>(null);
  const [thresholdValue, setThresholdValue] = useState("10");

  useEffect(() => {
    if (!can("inventory:view")) return;
    let active = true;
    Promise.all([
      inventoryService.listProductInventory(),
      inventoryService.listMovementHistory(),
    ]).then(([pRows, mRows]) => {
      if (!active) return;
      setProducts(pRows);
      setMovements(mRows);
    });
    return () => {
      active = false;
    };
  }, [can, dataVersion]);

  if (!can("inventory:view")) {
    return (
      <AccessDenied
        roleLabel={ROLE_DEFINITIONS[role].label}
        sectionName="Inventory Management"
      />
    );
  }

  const canAdjust = can("inventory:adjust");
  const canEditThresholds = can("inventory:thresholds");

  const lowStockCount = products.filter(
    (p) => p.stockState === "low_stock"
  ).length;
  const outOfStockCount = products.filter(
    (p) => p.stockState === "out_of_stock"
  ).length;
  const totalMeters = products.reduce((s, p) => s + p.stockMeters, 0);

  const filteredProducts = products.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.colors.some((c) => c.name.toLowerCase().includes(q));
    const matchesState =
      stockFilter === "all" || p.stockState === stockFilter;
    return matchesSearch && matchesState;
  });

  const filteredMovements = movements.filter((m) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      m.productName.toLowerCase().includes(q) ||
      m.productSku.toLowerCase().includes(q) ||
      m.reason.toLowerCase().includes(q) ||
      m.actorName.toLowerCase().includes(q)
    );
  });

  const openMovementModal = (product: ProductInventoryRow) => {
    setSelectedProduct(product);
    setReason("Stock Received");
    setQuantityInput("10");
    setMoveNote("");
    setMoveModalOpen(true);
  };

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    const rawQty = Number(quantityInput);
    if (!Number.isFinite(rawQty) || rawQty === 0) {
      notify("Enter a non-zero meter amount.", "error");
      return;
    }

    // For Damaged, ensure negative delta; for Stock Received, positive;
    // Manual Adjustment accepts signed values as entered.
    let delta = rawQty;
    if (reason === "Stock Received") {
      delta = Math.abs(delta);
    } else if (reason === "Damaged") {
      delta = -Math.abs(delta);
    }

    setSavingMovement(true);
    try {
      await inventoryService.recordMovement({
        productId: selectedProduct.id,
        quantityChange: delta,
        reason,
        note: moveNote,
      });
      setMoveModalOpen(false);
      bumpDataVersion();
      notify(
        `Recorded ${delta > 0 ? `+${delta}` : delta}m on ${selectedProduct.sku} (${reason}).`
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to record movement.",
        "error"
      );
    } finally {
      setSavingMovement(false);
    }
  };

  const handleSaveThreshold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!thresholdProduct) return;
    const percent = Number(thresholdValue);
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      notify("Threshold must be between 0 and 100 percent.", "error");
      return;
    }
    try {
      await inventoryService.updateLowStockThreshold(
        thresholdProduct.id,
        percent
      );
      setThresholdModalOpen(false);
      bumpDataVersion();
      notify(
        `Updated low-stock threshold for ${thresholdProduct.sku} to ${percent}%.`
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to update threshold.",
        "error"
      );
    }
  };

  const handleExportInventoryCsv = () => {
    exportToCsv(
      "albarakah-fabric-inventory.csv",
      [
        "Product SKU",
        "Product",
        "Category",
        "Colors",
        "Waistcoat Option",
        "Stock (meters)",
        "Low-Stock Threshold (%)",
        "Stock Status",
      ],
      filteredProducts.map((p) => [
        p.sku,
        p.name,
        p.categoryName,
        p.colors.map((c) => c.name).join("; "),
        p.waistcoatEnabled ? "Yes" : "No",
        p.stockMeters,
        p.lowStockThresholdPercent,
        p.stockState,
      ])
    );
    notify("Fabric inventory exported to CSV.");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fabric Inventory"
        description="Track stock in meters per product, configure percentage low-stock alerts, and audit every stock movement."
        actions={
          <div className="flex flex-wrap gap-2">
            {can("reports:export") ? (
              <button
                type="button"
                onClick={handleExportInventoryCsv}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50 sm:min-h-0"
              >
                <Download className="h-4 w-4 text-emerald-700" />
                Export Stock CSV
              </button>
            ) : null}
            {canAdjust && products.length > 0 ? (
              <button
                type="button"
                onClick={() => openMovementModal(products[0])}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 sm:min-h-0"
              >
                <ArrowDownUp className="h-4 w-4" />
                Record Stock Movement
              </button>
            ) : null}
          </div>
        }
      />

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Tracked Products"
          value={products.length}
          subtext="Fabric products with meter stock"
          icon={<Package className="h-4 w-4 text-stone-500" />}
        />
        <StatCard
          label="Total Meters on Hand"
          value={`${totalMeters}m`}
          subtext="Across all products"
          tone="success"
        />
        <StatCard
          label="Low-Stock Alerts"
          value={lowStockCount}
          subtext="Below percentage threshold"
          icon={<AlertTriangle className="h-4 w-4 text-amber-600" />}
          tone={lowStockCount > 0 ? "warning" : "default"}
        />
        <StatCard
          label="Out of Stock"
          value={outOfStockCount}
          subtext="Products unavailable on storefront"
          tone={outOfStockCount > 0 ? "warning" : "default"}
        />
      </div>

      {/* Low-stock Banner */}
      {lowStockCount + outOfStockCount > 0 ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong>{outOfStockCount} out-of-stock</strong> and{" "}
              <strong>{lowStockCount} low-stock</strong> products require
              restock attention.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab("levels");
              setStockFilter("low_stock");
            }}
            className="inline-flex min-h-11 items-center rounded-lg border border-amber-300 bg-white px-3 py-1 font-medium text-amber-900 hover:bg-amber-100 sm:min-h-0"
          >
            Filter Low Stock
          </button>
        </div>
      ) : null}

      {/* Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-2">
        <div className="flex gap-1" role="tablist" aria-label="Inventory views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "levels"}
            onClick={() => setActiveTab("levels")}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              activeTab === "levels"
                ? "bg-emerald-800 text-white"
                : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            Stock by Product ({products.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "history"}
            onClick={() => setActiveTab("history")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              activeTab === "history"
                ? "bg-emerald-800 text-white"
                : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            <History className="h-4 w-4" />
            Movement History ({movements.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2 h-4 w-4 text-stone-400" />
            <input
              type="search"
              aria-label="Search products or movement history"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search SKU, product, color, staff..."
              className="rounded-lg border border-stone-300 bg-white py-1.5 pl-9 pr-3 text-xs sm:w-56"
            />
          </div>
          {activeTab === "levels" ? (
            <select
              aria-label="Filter by stock level"
              value={stockFilter}
              onChange={(e) =>
                setStockFilter(
                  e.target.value as
                    | "all"
                    | "low_stock"
                    | "out_of_stock"
                    | "in_stock"
                )
              }
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Stock States</option>
              <option value="low_stock">Low Stock Only</option>
              <option value="out_of_stock">Out of Stock Only</option>
              <option value="in_stock">Healthy Stock</option>
            </select>
          ) : null}
        </div>
      </div>

      {activeTab === "levels" ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-stone-200 text-sm">
              <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Product SKU</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Colors</th>
                  <th className="px-4 py-3">Stock (m)</th>
                  <th className="px-4 py-3">Low-Stock Alert</th>
                  <th className="px-4 py-3">State</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 bg-white">
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-stone-800">
                      {product.sku}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-stone-900">
                        {product.name}
                      </div>
                      <div className="text-xs text-stone-500">
                        {product.categoryName}
                        {product.waistcoatEnabled ? " · +waistcoat" : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        {product.colors.slice(0, 4).map((c) => (
                          <span
                            key={c.id}
                            title={`${c.name} ${c.hex}`}
                            className="h-3.5 w-3.5 rounded-full border border-stone-300"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                        <span className="text-[10px] text-stone-500">
                          {product.colors.length} color(s)
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums text-stone-900">
                      {product.stockMeters}m
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-stone-600">
                      {product.lowStockThresholdPercent}%
                      {canEditThresholds ? (
                        <button
                          type="button"
                          onClick={() => {
                            setThresholdProduct(product);
                            setThresholdValue(
                              String(product.lowStockThresholdPercent)
                            );
                            setThresholdModalOpen(true);
                          }}
                          className="ml-2 inline-flex min-h-11 items-center text-emerald-800 hover:underline sm:min-h-0"
                        >
                          Edit
                        </button>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {product.stockState === "out_of_stock" ? (
                        <Badge tone="rose">Out of Stock</Badge>
                      ) : product.stockState === "low_stock" ? (
                        <Badge tone="amber">Low Stock</Badge>
                      ) : (
                        <Badge tone="emerald">In Stock</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canAdjust ? (
                        <button
                          type="button"
                          onClick={() => openMovementModal(product)}
                          className="inline-flex min-h-11 items-center rounded-lg border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 sm:min-h-0 sm:px-2.5"
                        >
                          Adjust Stock
                        </button>
                      ) : (
                        <span className="text-xs text-stone-400">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredProducts.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">
              {products.length === 0
                ? "No products yet. Create products in the Catalog to start tracking fabric stock."
                : "No products match your filters."}
            </p>
          ) : null}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-stone-200 text-sm">
              <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Meter Change</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Staff Member</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 bg-white">
                {filteredMovements.map((mov) => (
                  <tr key={mov.id} className="hover:bg-stone-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-600">
                      {formatDateTime(mov.timestamp)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-medium text-stone-800">
                        {mov.productSku}
                      </div>
                      <div className="text-xs text-stone-500">
                        {mov.productName}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <span
                        className={`font-semibold ${
                          mov.quantityChange >= 0
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }`}
                      >
                        {mov.quantityChange > 0
                          ? `+${mov.quantityChange}m`
                          : `${mov.quantityChange}m`}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          mov.reason === "Stock Received" ||
                          mov.reason === "Order Cancelled" ||
                          mov.reason === "Return"
                            ? "emerald"
                            : mov.reason === "Damaged"
                              ? "rose"
                              : "indigo"
                        }
                      >
                        {mov.reason}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-stone-800">
                      {mov.actorName}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {mov.note || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredMovements.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">
              No stock movements recorded yet.
            </p>
          ) : null}
        </Card>
      )}

      {/* Record Movement Modal */}
      <Modal
        open={moveModalOpen}
        onClose={() => setMoveModalOpen(false)}
        title="Record Inventory Movement"
        subtitle="All stock changes are logged in meters with reason, staff member, and timestamp."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleRecordMovement} className="space-y-4">
          <div>
            <label
              htmlFor="mov-product"
              className="block text-xs font-medium text-stone-700"
            >
              Product *
            </label>
            <select
              id="mov-product"
              value={selectedProduct?.id ?? ""}
              onChange={(e) => {
                const found = products.find((p) => p.id === e.target.value);
                if (found) setSelectedProduct(found);
              }}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name} [Avail: {p.stockMeters}m]
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="mov-reason"
                className="block text-xs font-medium text-stone-700"
              >
                Movement Reason *
              </label>
              <select
                id="mov-reason"
                value={reason}
                onChange={(e) =>
                  setReason(e.target.value as InventoryMovementReason)
                }
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                {MANUAL_MOVEMENT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="mov-qty"
                className="block text-xs font-medium text-stone-700"
              >
                {reason === "Manual Adjustment"
                  ? "Meter Change (+/-) *"
                  : reason === "Damaged"
                    ? "Meters Damaged (deducted) *"
                    : "Meters Received *"}
              </label>
              <input
                id="mov-qty"
                type="number"
                step={0.5}
                required
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="mov-note"
              className="block text-xs font-medium text-stone-700"
            >
              Reference / Note
            </label>
            <input
              id="mov-note"
              type="text"
              value={moveNote}
              onChange={(e) => setMoveNote(e.target.value)}
              placeholder="e.g., Mill batch #FB-904 or cycle count correction"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-600">
            Recorded by:{" "}
            <strong className="text-stone-900">
              {currentUser?.name ?? "Staff"}
            </strong>
          </div>

          <div className="flex justify-end gap-2 border-t border-stone-200 pt-3">
            <button
              type="button"
              onClick={() => setMoveModalOpen(false)}
              className="inline-flex min-h-11 items-center rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 sm:min-h-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingMovement}
              className="inline-flex min-h-11 items-center rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 sm:min-h-0"
            >
              {savingMovement ? "Saving..." : "Record Movement"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Low-stock Threshold Modal */}
      <Modal
        open={thresholdModalOpen}
        onClose={() => setThresholdModalOpen(false)}
        title="Configure Low-Stock Threshold"
        subtitle={
          thresholdProduct
            ? `${thresholdProduct.sku} — ${thresholdProduct.name}`
            : undefined
        }
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveThreshold} className="space-y-4">
          <div>
            <label
              htmlFor="threshold-input"
              className="block text-xs font-medium text-stone-700"
            >
              Alert when remaining stock falls to this percentage of total
              meters:
            </label>
            <input
              id="threshold-input"
              type="number"
              min={0}
              max={100}
              required
              value={thresholdValue}
              onChange={(e) => setThresholdValue(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            {thresholdProduct ? (
              <p className="mt-1 text-[11px] text-stone-500">
                Currently alerts at ≤{" "}
                {Math.round(
                  ((thresholdProduct.stockTotalMeters ||
                    thresholdProduct.stockMeters) *
                    thresholdProduct.lowStockThresholdPercent) /
                    100
                )}
                m ({thresholdProduct.lowStockThresholdPercent}% of{" "}
                {thresholdProduct.stockTotalMeters ||
                  thresholdProduct.stockMeters}
                m).
              </p>
            ) : null}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setThresholdModalOpen(false)}
              className="inline-flex min-h-11 items-center rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 sm:min-h-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white sm:min-h-0"
            >
              Save Threshold
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

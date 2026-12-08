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
  VariantInventoryRow,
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
  "Return",
  "Damaged",
];

export default function InventoryPage() {
  const { currentUser, can, role, dataVersion, bumpDataVersion, notify } =
    useAdminAuth();

  const [activeTab, setActiveTab] = useState<"levels" | "history">("levels");
  const [variants, setVariants] = useState<VariantInventoryRow[]>([]);
  const [movements, setMovements] = useState<MovementHistoryRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<
    "all" | "low_stock" | "out_of_stock" | "in_stock"
  >("all");

  // Record Movement Modal
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [selectedVariant, setSelectedVariant] =
    useState<VariantInventoryRow | null>(null);
  const [reason, setReason] =
    useState<InventoryMovementReason>("Stock Received");
  const [quantityInput, setQuantityInput] = useState("10");
  const [moveNote, setMoveNote] = useState("");
  const [savingMovement, setSavingMovement] = useState(false);

  // Threshold Modal
  const [thresholdModalOpen, setThresholdModalOpen] = useState(false);
  const [thresholdVariant, setThresholdVariant] =
    useState<VariantInventoryRow | null>(null);
  const [thresholdValue, setThresholdValue] = useState("5");

  useEffect(() => {
    if (!can("inventory:view")) return;
    let active = true;
    Promise.all([
      inventoryService.listVariantInventory(),
      inventoryService.listMovementHistory(),
    ]).then(([vRows, mRows]) => {
      if (!active) return;
      setVariants(vRows);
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

  const lowStockCount = variants.filter(
    (v) => v.stockState === "low_stock"
  ).length;
  const outOfStockCount = variants.filter(
    (v) => v.stockState === "out_of_stock"
  ).length;
  const totalUnits = variants.reduce((s, v) => s + v.availableQuantity, 0);

  const filteredVariants = variants.filter((v) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      v.productName.toLowerCase().includes(q) ||
      v.sku.toLowerCase().includes(q) ||
      v.color.toLowerCase().includes(q) ||
      v.size.toLowerCase().includes(q);
    const matchesState =
      stockFilter === "all" || v.stockState === stockFilter;
    return matchesSearch && matchesState;
  });

  const filteredMovements = movements.filter((m) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      m.productName.toLowerCase().includes(q) ||
      m.variantSku.toLowerCase().includes(q) ||
      m.reason.toLowerCase().includes(q) ||
      m.actorName.toLowerCase().includes(q)
    );
  });

  const openMovementModal = (variant: VariantInventoryRow) => {
    setSelectedVariant(variant);
    setReason("Stock Received");
    setQuantityInput("10");
    setMoveNote("");
    setMoveModalOpen(true);
  };

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVariant) return;

    const rawQty = Number(quantityInput);
    if (!Number.isFinite(rawQty) || rawQty === 0) {
      notify("Enter a non-zero quantity.", "error");
      return;
    }

    // For Damaged, ensure negative delta; for Stock Received / Return, positive;
    // Manual Adjustment accepts signed integers as entered.
    let delta = Math.trunc(rawQty);
    if (reason === "Stock Received" || reason === "Return") {
      delta = Math.abs(delta);
    } else if (reason === "Damaged") {
      delta = -Math.abs(delta);
    }

    setSavingMovement(true);
    try {
      await inventoryService.recordMovement({
        variantId: selectedVariant.id,
        quantityChange: delta,
        reason,
        actorId: currentUser?.id ?? "",
        actorName: currentUser?.name ?? "",
        note: moveNote,
      });
      setMoveModalOpen(false);
      bumpDataVersion();
      notify(
        `Recorded ${delta > 0 ? `+${delta}` : delta} units on ${selectedVariant.sku} (${reason}).`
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
    if (!thresholdVariant) return;
    try {
      await inventoryService.updateLowStockThreshold(
        thresholdVariant.id,
        Number(thresholdValue)
      );
      setThresholdModalOpen(false);
      bumpDataVersion();
      notify(`Updated low-stock threshold for ${thresholdVariant.sku}.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to update threshold.",
        "error"
      );
    }
  };

  const handleExportInventoryCsv = () => {
    exportToCsv(
      "albarakah-variant-inventory.csv",
      [
        "Variant SKU",
        "Product",
        "Category",
        "Size",
        "Color",
        "Available Qty",
        "Low-Stock Threshold",
        "Stock Status",
      ],
      filteredVariants.map((v) => [
        v.sku,
        v.productName,
        v.categoryName,
        v.size,
        v.color,
        v.availableQuantity,
        v.lowStockThreshold,
        v.stockState,
      ])
    );
    notify("Variant inventory exported to CSV.");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Variant Inventory"
        description="Track stock by size and color variant, configure low-stock alerts, and audit every stock movement."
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
            {canAdjust && variants.length > 0 ? (
              <button
                type="button"
                onClick={() => openMovementModal(variants[0])}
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
          label="Tracked Variants"
          value={variants.length}
          subtext="Individual SKU + size + color units"
          icon={<Package className="h-4 w-4 text-stone-500" />}
        />
        <StatCard
          label="Total Units on Hand"
          value={totalUnits}
          subtext="Across active & draft products"
          tone="success"
        />
        <StatCard
          label="Low-Stock Alerts"
          value={lowStockCount}
          subtext="At or below variant threshold"
          icon={<AlertTriangle className="h-4 w-4 text-amber-600" />}
          tone={lowStockCount > 0 ? "warning" : "default"}
        />
        <StatCard
          label="Out of Stock"
          value={outOfStockCount}
          subtext="Variants unavailable on storefront"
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
              <strong>{lowStockCount} low-stock</strong> variants require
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
            Stock by Variant ({variants.length})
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
              aria-label="Search variants or movement history"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search SKU, product, staff..."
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
                  <th className="px-4 py-3">Variant SKU</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Size / Color</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Low Threshold</th>
                  <th className="px-4 py-3">State</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 bg-white">
                {filteredVariants.map((variant) => (
                  <tr key={variant.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-stone-800">
                      {variant.sku}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-stone-900">
                        {variant.productName}
                      </div>
                      <div className="text-xs text-stone-500">
                        {variant.categoryName}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-700">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="inline-block h-3 w-3 rounded-full border border-stone-300"
                          style={{ backgroundColor: variant.colorHex || "#64748b" }}
                        />
                        {variant.size} / {variant.color}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums text-stone-900">
                      {variant.availableQuantity}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-stone-600">
                      {variant.lowStockThreshold} units
                      {canEditThresholds ? (
                        <button
                          type="button"
                          onClick={() => {
                            setThresholdVariant(variant);
                            setThresholdValue(String(variant.lowStockThreshold));
                            setThresholdModalOpen(true);
                          }}
                          className="ml-2 inline-flex min-h-11 items-center text-emerald-800 hover:underline sm:min-h-0"
                        >
                          Edit
                        </button>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {variant.stockState === "out_of_stock" ? (
                        <Badge tone="rose">Out of Stock</Badge>
                      ) : variant.stockState === "low_stock" ? (
                        <Badge tone="amber">Low Stock</Badge>
                      ) : (
                        <Badge tone="emerald">In Stock</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canAdjust ? (
                        <button
                          type="button"
                          onClick={() => openMovementModal(variant)}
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
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-stone-200 text-sm">
              <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Variant &amp; Product</th>
                  <th className="px-4 py-3">Qty Change</th>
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
                        {mov.variantSku}
                      </div>
                      <div className="text-xs text-stone-500">
                        {mov.productName} ({mov.variantLabel})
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
                          ? `+${mov.quantityChange}`
                          : mov.quantityChange}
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
        </Card>
      )}

      {/* Record Movement Modal */}
      <Modal
        open={moveModalOpen}
        onClose={() => setMoveModalOpen(false)}
        title="Record Inventory Movement"
        subtitle="All stock changes are logged with quantity, reason, staff member, and timestamp."
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleRecordMovement} className="space-y-4">
          <div>
            <label
              htmlFor="mov-variant"
              className="block text-xs font-medium text-stone-700"
            >
              Product Variant *
            </label>
            <select
              id="mov-variant"
              value={selectedVariant?.id ?? ""}
              onChange={(e) => {
                const found = variants.find((v) => v.id === e.target.value);
                if (found) setSelectedVariant(found);
              }}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            >
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.sku} — {v.productName} ({v.size}/{v.color}) [Avail:{" "}
                  {v.availableQuantity}]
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
                  ? "Quantity Change (+/-) *"
                  : reason === "Damaged"
                    ? "Units Damaged (deducted) *"
                    : "Units Added *"}
              </label>
              <input
                id="mov-qty"
                type="number"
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
            <strong className="text-stone-900">{currentUser?.name ?? "Staff"}</strong>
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
          thresholdVariant
            ? `${thresholdVariant.sku} — ${thresholdVariant.productName}`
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
              Alert when available quantity is at or below:
            </label>
            <input
              id="threshold-input"
              type="number"
              min={0}
              required
              value={thresholdValue}
              onChange={(e) => setThresholdValue(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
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

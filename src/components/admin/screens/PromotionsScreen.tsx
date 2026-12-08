"use client";

import React, { useEffect, useState } from "react";
import { Edit3, Plus, Power, Tag } from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { formatCurrency, formatDate } from "@/lib/format";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import { promotionService } from "@/services/promotionService";
import { DiscountType, Promotion, StoreContent } from "@/types/domain";
import {
  AccessDenied,
  Badge,
  Card,
  Modal,
  PageHeader,
} from "@/components/ui/Primitives";

function getPromotionLifecycle(
  promo: Promotion
): { label: string; tone: "emerald" | "amber" | "rose" | "slate" } {
  const today = new Date().toISOString().slice(0, 10);
  if (!promo.isActive) return { label: "Disabled", tone: "slate" };
  if (promo.usageCount >= promo.usageLimit)
    return { label: "Limit Reached", tone: "rose" };
  if (promo.validTo < today) return { label: "Expired", tone: "rose" };
  if (promo.validFrom > today) return { label: "Scheduled", tone: "amber" };
  return { label: "Active", tone: "emerald" };
}

export default function PromotionsPage() {
  const { can, role, dataVersion, bumpDataVersion, notify } = useAdminAuth();

  const [activeTab, setActiveTab] = useState<"discounts" | "content">(
    "discounts"
  );
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [storeContent, setStoreContent] = useState<StoreContent | null>(null);

  // Discount Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<Promotion | null>(null);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("percentage");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("");
  const [validFrom, setValidFrom] = useState("");
  const [validTo, setValidTo] = useState("");
  const [usageLimit, setUsageLimit] = useState("100");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!can("promotions:view")) return;
    let active = true;
    Promise.all([
      promotionService.listPromotions(),
      promotionService.getStoreContent(),
    ]).then(([promos, content]) => {
      if (!active) return;
      setPromotions(promos);
      setStoreContent(content);
    });
    return () => {
      active = false;
    };
  }, [can, dataVersion]);

  if (!can("promotions:view")) {
    return (
      <AccessDenied
        roleLabel={ROLE_DEFINITIONS[role].label}
        sectionName="Promotions & Store Content"
      />
    );
  }

  const canWrite = can("promotions:write");

  const openPromoModal = (promo: Promotion | null) => {
    setEditingPromo(promo);
    const today = new Date().toISOString().slice(0, 10);
    const nextMonth = new Date(Date.now() + 30 * 86400000)
      .toISOString()
      .slice(0, 10);

    if (promo) {
      setCode(promo.code);
      setDescription(promo.description);
      setDiscountType(promo.discountType);
      setDiscountValue(String(promo.discountValue));
      setMinOrderAmount(promo.minOrderAmount ? String(promo.minOrderAmount) : "");
      setValidFrom(promo.validFrom);
      setValidTo(promo.validTo);
      setUsageLimit(String(promo.usageLimit));
      setIsActive(promo.isActive);
    } else {
      setCode("");
      setDescription("");
      setDiscountType("percentage");
      setDiscountValue("10");
      setMinOrderAmount("3000");
      setValidFrom(today);
      setValidTo(nextMonth);
      setUsageLimit("100");
      setIsActive(true);
    }
    setModalOpen(true);
  };

  const handleSavePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await promotionService.savePromotion({
        id: editingPromo?.id,
        code,
        description,
        discountType,
        discountValue: Number(discountValue) || 0,
        minOrderAmount: minOrderAmount ? Number(minOrderAmount) : undefined,
        validFrom,
        validTo,
        usageLimit: Number(usageLimit) || 1,
        isActive,
      });
      setModalOpen(false);
      bumpDataVersion();
      notify(
        editingPromo
          ? `Updated promotion ${code.toUpperCase()}.`
          : `Created promotion ${code.toUpperCase()}.`
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to save promotion.",
        "error"
      );
    }
  };

  const handleTogglePromo = async (promo: Promotion) => {
    try {
      await promotionService.togglePromotion(promo.id);
      bumpDataVersion();
      notify(
        `${promo.code} ${promo.isActive ? "disabled" : "activated"}.`
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to toggle promotion.",
        "error"
      );
    }
  };

  const handleSaveStoreContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeContent) return;
    try {
      await promotionService.updateStoreContent(storeContent);
      bumpDataVersion();
      notify("Updated storefront banners, policies, and contact settings.");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to save store content.",
        "error"
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Promotions & Store Content"
        description="Manage discount codes, validity windows, usage limits, homepage banners, and store policies."
        actions={
          canWrite && activeTab === "discounts" ? (
            <button
              type="button"
              onClick={() => openPromoModal(null)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 sm:min-h-0"
            >
              <Plus className="h-4 w-4" />
              Create Discount Code
            </button>
          ) : null
        }
      />

      {/* Tabs */}
      <div
        className="flex border-b border-stone-200"
        role="tablist"
        aria-label="Promotions sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "discounts"}
          onClick={() => setActiveTab("discounts")}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === "discounts"
              ? "border-emerald-800 text-emerald-900"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          Discount Codes ({promotions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "content"}
          onClick={() => setActiveTab("content")}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === "content"
              ? "border-emerald-800 text-emerald-900"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          Banners &amp; Store Policies
        </button>
      </div>

      {activeTab === "discounts" ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-stone-200 text-sm">
              <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Validity Window</th>
                  <th className="px-4 py-3">Usage Limit</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 bg-white">
                {promotions.map((promo) => {
                  const lifecycle = getPromotionLifecycle(promo);
                  const pctUsed = Math.min(
                    100,
                    Math.round((promo.usageCount / promo.usageLimit) * 100)
                  );
                  return (
                    <tr key={promo.id} className="hover:bg-stone-50/70">
                      <td className="px-4 py-3">
                        <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-stone-900">
                          <Tag className="h-3.5 w-3.5 text-emerald-700" />
                          {promo.code}
                        </div>
                        <p className="mt-0.5 text-xs text-stone-500">
                          {promo.description}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-semibold text-stone-900">
                          {promo.discountType === "percentage"
                            ? `${promo.discountValue}% off`
                            : `${formatCurrency(promo.discountValue)} off`}
                        </div>
                        {promo.minOrderAmount ? (
                          <div className="text-stone-500">
                            Min spend {formatCurrency(promo.minOrderAmount)}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-700">
                        {formatDate(promo.validFrom)} →{" "}
                        {formatDate(promo.validTo)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="tabular-nums font-medium text-stone-800">
                          {promo.usageCount} / {promo.usageLimit} uses
                        </div>
                        <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-stone-100">
                          <div
                            className="h-full rounded-full bg-emerald-700"
                            style={{ width: `${pctUsed}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={lifecycle.tone}>{lifecycle.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canWrite ? (
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openPromoModal(promo)}
                              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-200 px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 sm:min-h-0 sm:px-2.5"
                            >
                              <Edit3 className="h-3.5 w-3.5" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePromo(promo)}
                              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-200 px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 sm:min-h-0 sm:px-2.5"
                            >
                              <Power className="h-3.5 w-3.5" />
                              {promo.isActive ? "Disable" : "Enable"}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-stone-400">
                            Read-only
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : storeContent ? (
        <form onSubmit={handleSaveStoreContent} className="space-y-6">
          <Card className="p-5">
            <h2 className="text-base font-semibold text-stone-900">
              Homepage Promotional Banners
            </h2>
            <p className="text-xs text-stone-500">
              Configure hero and seasonal collection callouts for the future storefront.
            </p>
            <div className="mt-4 space-y-4">
              {storeContent.banners.map((banner, idx) => (
                <div
                  key={banner.id}
                  className="grid gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3.5 sm:grid-cols-2"
                >
                  <div>
                    <label className="block text-xs font-medium text-stone-700">
                      Banner Title
                    </label>
                    <input
                      type="text"
                      disabled={!canWrite}
                      value={banner.title}
                      onChange={(e) => {
                        const next = [...storeContent.banners];
                        next[idx] = { ...banner, title: e.target.value };
                        setStoreContent({ ...storeContent, banners: next });
                      }}
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm disabled:bg-stone-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700">
                      Target Collection / Category Slug
                    </label>
                    <input
                      type="text"
                      disabled={!canWrite}
                      value={banner.targetSlug}
                      onChange={(e) => {
                        const next = [...storeContent.banners];
                        next[idx] = { ...banner, targetSlug: e.target.value };
                        setStoreContent({ ...storeContent, banners: next });
                      }}
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-mono text-sm disabled:bg-stone-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-stone-700">
                      Subtitle
                    </label>
                    <input
                      type="text"
                      disabled={!canWrite}
                      value={banner.subtitle}
                      onChange={(e) => {
                        const next = [...storeContent.banners];
                        next[idx] = { ...banner, subtitle: e.target.value };
                        setStoreContent({ ...storeContent, banners: next });
                      }}
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm disabled:bg-stone-100"
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-stone-900">
              Shipping, Return Policy &amp; Contact Details
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="sc-shipping"
                  className="block text-xs font-medium text-stone-700"
                >
                  Shipping Information
                </label>
                <textarea
                  id="sc-shipping"
                  rows={3}
                  disabled={!canWrite}
                  value={storeContent.shippingInfo}
                  onChange={(e) =>
                    setStoreContent({
                      ...storeContent,
                      shippingInfo: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs disabled:bg-stone-100"
                />
              </div>
              <div>
                <label
                  htmlFor="sc-return"
                  className="block text-xs font-medium text-stone-700"
                >
                  Exchange &amp; Return Policy
                </label>
                <textarea
                  id="sc-return"
                  rows={3}
                  disabled={!canWrite}
                  value={storeContent.returnPolicy}
                  onChange={(e) =>
                    setStoreContent({
                      ...storeContent,
                      returnPolicy: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs disabled:bg-stone-100"
                />
              </div>
              <div>
                <label
                  htmlFor="sc-whatsapp"
                  className="block text-xs font-medium text-stone-700"
                >
                  WhatsApp Checkout Number
                </label>
                <input
                  id="sc-whatsapp"
                  type="text"
                  disabled={!canWrite}
                  value={storeContent.whatsappOrderNumber}
                  onChange={(e) =>
                    setStoreContent({
                      ...storeContent,
                      whatsappOrderNumber: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm disabled:bg-stone-100"
                />
              </div>
              <div>
                <label
                  htmlFor="sc-email"
                  className="block text-xs font-medium text-stone-700"
                >
                  Store Support Email
                </label>
                <input
                  id="sc-email"
                  type="email"
                  disabled={!canWrite}
                  value={storeContent.contactEmail}
                  onChange={(e) =>
                    setStoreContent({
                      ...storeContent,
                      contactEmail: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm disabled:bg-stone-100"
                />
              </div>
            </div>

            {canWrite ? (
              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center rounded-xl bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 sm:min-h-0"
                >
                  Save Store Content
                </button>
              </div>
            ) : null}
          </Card>
        </form>
      ) : null}

      {/* Discount Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingPromo
            ? `Edit Promotion — ${editingPromo.code}`
            : "Create Discount Code"
        }
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSavePromotion} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="promo-code"
                className="block text-xs font-medium text-stone-700"
              >
                Discount Code *
              </label>
              <input
                id="promo-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="WELCOME10"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm uppercase"
              />
            </div>

            <div>
              <label
                htmlFor="promo-limit"
                className="block text-xs font-medium text-stone-700"
              >
                Usage Limit *
              </label>
              <input
                id="promo-limit"
                type="number"
                min={1}
                required
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="promo-type"
                className="block text-xs font-medium text-stone-700"
              >
                Discount Type
              </label>
              <select
                id="promo-type"
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as DiscountType)
                }
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (PKR)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="promo-value"
                className="block text-xs font-medium text-stone-700"
              >
                Discount Value *
              </label>
              <input
                id="promo-value"
                type="number"
                min={1}
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="promo-from"
                className="block text-xs font-medium text-stone-700"
              >
                Valid From *
              </label>
              <input
                id="promo-from"
                type="date"
                required
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="promo-to"
                className="block text-xs font-medium text-stone-700"
              >
                Valid To *
              </label>
              <input
                id="promo-to"
                type="date"
                required
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="promo-min"
                className="block text-xs font-medium text-stone-700"
              >
                Minimum Order Amount (Optional)
              </label>
              <input
                id="promo-min"
                type="number"
                min={0}
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-medium text-stone-800">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-300 text-emerald-700"
                />
                Promotion Enabled
              </label>
            </div>
          </div>

          <div>
            <label
              htmlFor="promo-desc"
              className="block text-xs font-medium text-stone-700"
            >
              Description
            </label>
            <input
              id="promo-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-stone-200 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="inline-flex min-h-11 items-center rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium text-stone-700 sm:min-h-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 sm:min-h-0"
            >
              Save Promotion
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

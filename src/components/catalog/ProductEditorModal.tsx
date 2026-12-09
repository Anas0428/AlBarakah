"use client";

import React, { useState } from "react";
import { ImagePlus, Plus, Star, Trash2, Upload } from "lucide-react";
import { catalogService, StorefrontProduct, SaveProductInput } from "@/services/catalogService";
import { Category, ProductColor, ProductImage, ProductStatus } from "@/types/domain";
import { Modal } from "@/components/ui/Primitives";

interface EditableColor {
  id?: string;
  name: string;
  hex: string;
}

export function ProductEditorModal({
  open,
  onClose,
  editingProduct,
  categories,
  onSaved,
  onError,
}: {
  open: boolean;
  onClose: () => void;
  editingProduct: StorefrontProduct | null;
  categories: Category[];
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingProduct ? `Edit Product — ${editingProduct.name}` : "Create Product"}
      subtitle="Manage core product attributes, images, colors, waistcoat option, and fabric meter stock."
      maxWidthClass="max-w-4xl"
    >
      {open ? (
        <ProductEditorForm
          key={editingProduct?.id ?? "new-product"}
          onClose={onClose}
          editingProduct={editingProduct}
          categories={categories}
          onSaved={onSaved}
          onError={onError}
        />
      ) : null}
    </Modal>
  );
}

function ProductEditorForm({
  onClose,
  editingProduct,
  categories,
  onSaved,
  onError,
}: {
  onClose: () => void;
  editingProduct: StorefrontProduct | null;
  categories: Category[];
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}) {
  const regularCategories = categories.filter((c) => c.kind === "category");
  const collections = categories.filter((c) => c.kind === "collection");

  const [name, setName] = useState(editingProduct?.name ?? "");
  const [sku, setSku] = useState(editingProduct?.sku ?? "ALB-NEW-101");
  const [description, setDescription] = useState(
    editingProduct?.description ?? ""
  );
  const [categoryId, setCategoryId] = useState(
    editingProduct?.categoryId ?? regularCategories[0]?.id ?? ""
  );
  const [collectionIds, setCollectionIds] = useState<string[]>(
    editingProduct?.collectionIds ?? []
  );
  const [basePrice, setBasePrice] = useState(
    editingProduct ? String(editingProduct.basePrice) : "5500"
  );
  const [salePrice, setSalePrice] = useState(
    editingProduct?.salePrice ? String(editingProduct.salePrice) : ""
  );
  const [status, setStatus] = useState<ProductStatus>(
    editingProduct?.status ?? "draft"
  );
  const [visibility, setVisibility] = useState<"visible" | "hidden">(
    editingProduct?.visibility ?? "hidden"
  );
  const [isFeatured, setIsFeatured] = useState(
    editingProduct?.isFeatured ?? false
  );
  const [images, setImages] = useState<ProductImage[]>(
    editingProduct?.images ?? []
  );
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageAlt, setNewImageAlt] = useState("");
  const [colors, setColors] = useState<EditableColor[]>(
    editingProduct
      ? editingProduct.colors.map((c) => ({
          id: c.id,
          name: c.name,
          hex: c.hex,
        }))
      : []
  );
  const [waistcoatEnabled, setWaistcoatEnabled] = useState(
    editingProduct?.waistcoatEnabled ?? true
  );
  const [stockMeters, setStockMeters] = useState(
    editingProduct ? String(editingProduct.stockMeters) : "100"
  );
  const [stockTotalMeters, setStockTotalMeters] = useState(
    editingProduct
      ? String(editingProduct.stockTotalMeters || editingProduct.stockMeters)
      : "100"
  );
  const [lowStockThresholdPercent, setLowStockThresholdPercent] = useState(
    editingProduct
      ? String(editingProduct.lowStockThresholdPercent ?? 10)
      : "10"
  );
  const [saving, setSaving] = useState(false);

  const handleCollectionToggle = (colId: string) => {
    setCollectionIds((prev) =>
      prev.includes(colId) ? prev.filter((id) => id !== colId) : [...prev, colId]
    );
  };

  const handleAddImageUrl = () => {
    const trimmed = newImageUrl.trim();
    if (!trimmed) return;
    setImages((prev) => [
      ...prev,
      {
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        url: trimmed,
        alt: newImageAlt.trim() || name || "Product image",
        isPrimary: prev.length === 0,
      },
    ]);
    setNewImageUrl("");
    setNewImageAlt("");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") return;
        const dataUrl = reader.result;
        setImages((prev) => [
          ...prev,
          {
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            url: dataUrl,
            alt: file.name.replace(/\.[^.]+$/, ""),
            isPrimary: prev.length === 0,
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const handleSetPrimaryImage = (imageId: string) => {
    setImages((prev) =>
      prev.map((img) => ({
        ...img,
        isPrimary: img.id === imageId,
      }))
    );
  };

  const handleRemoveImage = (imageId: string) => {
    setImages((prev) => {
      const filtered = prev.filter((img) => img.id !== imageId);
      if (filtered.length > 0 && !filtered.some((i) => i.isPrimary)) {
        filtered[0] = { ...filtered[0], isPrimary: true };
      }
      return filtered;
    });
  };

  const handleAddColor = () => {
    setColors((prev) => [
      ...prev,
      {
        name: "",
        hex: "#475569",
      },
    ]);
  };

  const handleColorChange = (
    index: number,
    field: keyof EditableColor,
    value: string
  ) => {
    setColors((prev) =>
      prev.map((c, idx) => (idx === index ? { ...c, [field]: value } : c))
    );
  };

  const handleRemoveColor = (index: number) => {
    setColors((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sku.trim() || !categoryId) {
      onError("Product name, SKU, and category are required.");
      return;
    }
    if (colors.some((c) => !c.name.trim())) {
      onError("Every color requires a name.");
      return;
    }

    setSaving(true);
    try {
      const payload: SaveProductInput = {
        id: editingProduct?.id,
        name,
        sku,
        description,
        categoryId,
        collectionIds,
        basePrice: Number(basePrice) || 0,
        salePrice: salePrice ? Number(salePrice) : undefined,
        status,
        visibility,
        isFeatured,
        images,
        colors: colors.map(
          (c): ProductColor => ({
            id: c.id || `clr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            name: c.name.trim(),
            hex: c.hex || "#475569",
          })
        ),
        waistcoatEnabled,
        stockMeters: Number(stockMeters) || 0,
        stockTotalMeters: Number(stockTotalMeters) || 0,
        lowStockThresholdPercent: Number(lowStockThresholdPercent) || 0,
      };
      await catalogService.saveProduct(payload);
      onSaved(
        editingProduct
          ? `Updated "${name.trim()}".`
          : `Created "${name.trim()}".`
      );
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to save product.");
    } finally {
      setSaving(false);
    }
  };

  return (
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Core Info */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="prod-name"
              className="block text-xs font-medium text-stone-700"
            >
              Product Name *
            </label>
            <input
              id="prod-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Emerald Botanical 3-Piece Lawn Suit"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-hidden"
            />
          </div>

          <div>
            <label
              htmlFor="prod-sku"
              className="block text-xs font-medium text-stone-700"
            >
              Master SKU *
            </label>
            <input
              id="prod-sku"
              type="text"
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="ALB-LWN-101"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm focus:border-emerald-700 focus:outline-hidden"
            />
          </div>

          <div>
            <label
              htmlFor="prod-category"
              className="block text-xs font-medium text-stone-700"
            >
              Category *
            </label>
            <select
              id="prod-category"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-emerald-700 focus:outline-hidden"
            >
              {regularCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prod-base-price"
                className="block text-xs font-medium text-stone-700"
              >
                Base Price (PKR) *
              </label>
              <input
                id="prod-base-price"
                type="number"
                min={0}
                required
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-hidden"
              />
            </div>
            <div>
              <label
                htmlFor="prod-sale-price"
                className="block text-xs font-medium text-stone-700"
              >
                Sale Price (Optional)
              </label>
              <input
                id="prod-sale-price"
                type="number"
                min={0}
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="—"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        <div>
          <label
            htmlFor="prod-desc"
            className="block text-xs font-medium text-stone-700"
          >
            Description
          </label>
          <textarea
            id="prod-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Fabric weave, embroidery details, and styling notes..."
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-hidden"
          />
        </div>

        {/* Status, Visibility, Featured & Collections */}
        <div className="grid gap-4 rounded-xl border border-stone-200 bg-stone-50 p-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="prod-status"
              className="block text-xs font-medium text-stone-700"
            >
              Publish Status
            </label>
            <select
              id="prod-status"
              value={status}
              onChange={(e) => {
                const next = e.target.value as ProductStatus;
                setStatus(next);
                setVisibility(next === "published" ? "visible" : "hidden");
              }}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="prod-visibility"
              className="block text-xs font-medium text-stone-700"
            >
              Storefront Visibility
            </label>
            <select
              id="prod-visibility"
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as "visible" | "hidden")
              }
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="visible">Visible on Storefront</option>
              <option value="hidden">Hidden</option>
            </select>
          </div>

          <div className="flex flex-col justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-stone-800">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-emerald-700 focus:ring-emerald-700"
              />
              Featured on Homepage
            </label>
            <div className="flex flex-wrap gap-2">
              {collections.map((col) => (
                <label
                  key={col.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-stone-200 bg-white px-2 py-1 text-[11px] text-stone-700"
                >
                  <input
                    type="checkbox"
                    checked={collectionIds.includes(col.id)}
                    onChange={() => handleCollectionToggle(col.id)}
                    className="h-3.5 w-3.5 rounded border-stone-300 text-emerald-700"
                  />
                  {col.name}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Multi-Image Handling */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">
                Product Images
              </h3>
              <p className="text-xs text-stone-500">
                Upload local images or attach URLs, then mark one as primary.
              </p>
            </div>
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 sm:min-h-0">
              <Upload className="h-3.5 w-3.5" />
              Upload Image File
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {images.map((img) => (
              <div
                key={img.id}
                className={`relative overflow-hidden rounded-xl border p-2 ${
                  img.isPrimary
                    ? "border-emerald-600 bg-emerald-50/40"
                    : "border-stone-200 bg-white"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={img.alt}
                  className="h-28 w-full rounded-lg bg-stone-100 object-cover"
                />
                <div className="mt-2 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => handleSetPrimaryImage(img.id)}
                    className={`inline-flex min-h-10 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium sm:min-h-0 ${
                      img.isPrimary
                        ? "bg-emerald-700 text-white"
                        : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                    }`}
                  >
                    <Star className="h-3 w-3" />
                    {img.isPrimary ? "Primary" : "Set Primary"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(img.id)}
                    aria-label={`Remove image ${img.alt}`}
                    className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-md p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-700 sm:min-h-0 sm:min-w-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newImageUrl}
              onChange={(e) => setNewImageUrl(e.target.value)}
              placeholder="/images/products/ivory-chikankari.svg or https://..."
              aria-label="Image URL"
              className="min-w-[220px] flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={newImageAlt}
              onChange={(e) => setNewImageAlt(e.target.value)}
              placeholder="Descriptive alt text"
              aria-label="Image alt text"
              className="w-44 rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={handleAddImageUrl}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 sm:min-h-0"
            >
              <ImagePlus className="h-3.5 w-3.5" /> Add URL
            </button>
          </div>
        </div>

        {/* Colors Editor */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">
                Colors
              </h3>
              <p className="text-xs text-stone-500">
                Each color&apos;s hex code is shown to customers on the product
                page. Enter a code or pick from the spectrum.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddColor}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-700/30 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100 sm:min-h-0"
            >
              <Plus className="h-3.5 w-3.5" /> Add Color
            </button>
          </div>

          {colors.length === 0 ? (
            <p className="rounded-lg border border-dashed border-stone-300 px-3 py-4 text-center text-xs text-stone-500">
              No colors added — customers will not see a color selector.
            </p>
          ) : (
            <div className="space-y-2">
              {colors.map((color, idx) => (
                <div
                  key={color.id || idx}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-white px-2.5 py-2"
                >
                  <input
                    type="color"
                    aria-label={`Color ${idx + 1} swatch`}
                    value={color.hex || "#475569"}
                    onChange={(e) =>
                      handleColorChange(idx, "hex", e.target.value)
                    }
                    className="h-8 w-10 cursor-pointer rounded border border-stone-200 p-0.5"
                  />
                  <input
                    type="text"
                    value={color.hex}
                    onChange={(e) =>
                      handleColorChange(idx, "hex", e.target.value)
                    }
                    placeholder="#RRGGBB"
                    aria-label={`Color ${idx + 1} hex code`}
                    className="w-24 rounded border border-stone-300 px-2 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="text"
                    required={colors.length > 0}
                    value={color.name}
                    onChange={(e) =>
                      handleColorChange(idx, "name", e.target.value)
                    }
                    placeholder="Color name (e.g., Emerald)"
                    aria-label={`Color ${idx + 1} name`}
                    className="min-w-[140px] flex-1 rounded border border-stone-300 px-2 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveColor(idx)}
                    aria-label={`Remove color ${idx + 1}`}
                    className="inline-flex min-h-10 min-w-10 items-center justify-center rounded p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-700 sm:min-h-0 sm:min-w-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Waistcoat Option + Meter Stock */}
        <div className="grid gap-4 rounded-xl border border-stone-200 bg-stone-50 p-4 sm:grid-cols-2">
          <div className="flex items-start gap-3">
            <input
              id="prod-waistcoat"
              type="checkbox"
              checked={waistcoatEnabled}
              onChange={(e) => setWaistcoatEnabled(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-stone-300 text-emerald-700 focus:ring-emerald-700"
            />
            <div>
              <label
                htmlFor="prod-waistcoat"
                className="text-xs font-semibold text-stone-800"
              >
                Offer &quot;Suit with Waistcoat&quot; option
              </label>
              <p className="mt-0.5 text-[11px] text-stone-500">
                Customers can choose Suit (4m) or Suit with Waistcoat (5m) per
                unit when enabled.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="prod-stock-meters"
                className="block text-xs font-medium text-stone-700"
              >
                Stock (meters) *
              </label>
              <input
                id="prod-stock-meters"
                type="number"
                min={0}
                step={0.5}
                required
                value={stockMeters}
                onChange={(e) => setStockMeters(e.target.value)}
                placeholder="e.g., 100"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-hidden"
              />
            </div>
            <div>
              <label
                htmlFor="prod-stock-total"
                className="block text-xs font-medium text-stone-700"
              >
                Total Capacity (m)
              </label>
              <input
                id="prod-stock-total"
                type="number"
                min={0}
                step={0.5}
                value={stockTotalMeters}
                onChange={(e) => setStockTotalMeters(e.target.value)}
                placeholder="Defaults to stock"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-hidden"
              />
            </div>
            <div>
              <label
                htmlFor="prod-low-stock"
                className="block text-xs font-medium text-stone-700"
              >
                Low-Stock Alert (%)
              </label>
              <input
                id="prod-low-stock"
                type="number"
                min={0}
                max={100}
                value={lowStockThresholdPercent}
                onChange={(e) => setLowStockThresholdPercent(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-stone-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 sm:min-h-0"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-11 items-center rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 sm:min-h-0"
          >
            {saving
              ? "Saving..."
              : editingProduct
                ? "Save Changes"
                : "Create Product"}
          </button>
        </div>
      </form>
  );
}

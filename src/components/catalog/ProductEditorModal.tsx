"use client";

import React, { useState } from "react";
import { ImagePlus, Plus, Star, Trash2, Upload } from "lucide-react";
import { catalogService, ProductWithVariants, SaveProductInput } from "@/services/catalogService";
import { Category, ProductImage, ProductStatus } from "@/types/domain";
import { Modal } from "@/components/ui/Primitives";

interface EditableVariant {
  id?: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  priceOverride: string;
  availableQuantity: string;
  lowStockThreshold: string;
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
  editingProduct: ProductWithVariants | null;
  categories: Category[];
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingProduct ? `Edit Product — ${editingProduct.name}` : "Create Product"}
      subtitle="Manage core product attributes, multiple images, and size/color variants."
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
  editingProduct: ProductWithVariants | null;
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
    editingProduct?.images ?? [
      {
        id: "img-default-preview",
        url: "/images/products/emerald-lawn.svg",
        alt: "Product preview image",
        isPrimary: true,
      },
    ]
  );
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageAlt, setNewImageAlt] = useState("");
  const [variants, setVariants] = useState<EditableVariant[]>(
    editingProduct
      ? editingProduct.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          size: v.size,
          color: v.color,
          colorHex: v.colorHex || "#059669",
          priceOverride: v.priceOverride ? String(v.priceOverride) : "",
          availableQuantity: String(v.availableQuantity),
          lowStockThreshold: String(v.lowStockThreshold),
        }))
      : [
          {
            sku: "ALB-NEW-101-M",
            size: "M",
            color: "Emerald",
            colorHex: "#059669",
            priceOverride: "",
            availableQuantity: "10",
            lowStockThreshold: "5",
          },
        ]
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

  const handleAddVariant = () => {
    const base = sku.trim() || "ALB";
    setVariants((prev) => [
      ...prev,
      {
        sku: `${base}-V${prev.length + 1}`,
        size: "L",
        color: "Ivory",
        colorHex: "#d6d3d1",
        priceOverride: "",
        availableQuantity: "8",
        lowStockThreshold: "5",
      },
    ]);
  };

  const handleVariantChange = (
    index: number,
    field: keyof EditableVariant,
    value: string
  ) => {
    setVariants((prev) =>
      prev.map((v, idx) => (idx === index ? { ...v, [field]: value } : v))
    );
  };

  const handleRemoveVariant = (index: number) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sku.trim() || !categoryId) {
      onError("Product name, SKU, and category are required.");
      return;
    }
    if (variants.some((v) => !v.sku.trim() || !v.size.trim() || !v.color.trim())) {
      onError("Every variant requires a SKU, size, and color.");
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
        variants: variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          size: v.size,
          color: v.color,
          colorHex: v.colorHex,
          priceOverride: v.priceOverride ? Number(v.priceOverride) : undefined,
          availableQuantity: Number(v.availableQuantity) || 0,
          lowStockThreshold: Number(v.lowStockThreshold) || 5,
        })),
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

        {/* Variants Editor */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">
                Size &amp; Color Variants
              </h3>
              <p className="text-xs text-stone-500">
                Each variant maintains its own SKU, optional price override, and stock quantity.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddVariant}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-700/30 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100 sm:min-h-0"
            >
              <Plus className="h-3.5 w-3.5" /> Add Variant
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-stone-200">
            <table className="min-w-full divide-y divide-stone-200 text-xs">
              <thead className="bg-stone-50 text-left text-[11px] font-semibold uppercase text-stone-600">
                <tr>
                  <th className="px-2.5 py-2">Variant SKU *</th>
                  <th className="px-2.5 py-2">Size *</th>
                  <th className="px-2.5 py-2">Color *</th>
                  <th className="px-2.5 py-2">Price Override</th>
                  <th className="px-2.5 py-2">Stock Qty</th>
                  <th className="px-2.5 py-2">Low Threshold</th>
                  <th className="px-2.5 py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 bg-white">
                {variants.map((variant, idx) => (
                  <tr key={variant.id || idx}>
                    <td className="px-2.5 py-2">
                      <input
                        type="text"
                        required
                        aria-label={`Variant ${idx + 1} SKU`}
                        value={variant.sku}
                        onChange={(e) =>
                          handleVariantChange(idx, "sku", e.target.value)
                        }
                        className="w-36 rounded border border-stone-300 px-2 py-1 font-mono text-xs"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        type="text"
                        required
                        aria-label={`Variant ${idx + 1} size`}
                        value={variant.size}
                        onChange={(e) =>
                          handleVariantChange(idx, "size", e.target.value)
                        }
                        className="w-16 rounded border border-stone-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          aria-label={`Variant ${idx + 1} swatch`}
                          value={variant.colorHex}
                          onChange={(e) =>
                            handleVariantChange(idx, "colorHex", e.target.value)
                          }
                          className="h-6 w-6 cursor-pointer rounded border border-stone-200 p-0"
                        />
                        <input
                          type="text"
                          required
                          aria-label={`Variant ${idx + 1} color`}
                          value={variant.color}
                          onChange={(e) =>
                            handleVariantChange(idx, "color", e.target.value)
                          }
                          className="w-24 rounded border border-stone-300 px-2 py-1 text-xs"
                        />
                      </div>
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Variant ${idx + 1} price override`}
                        value={variant.priceOverride}
                        onChange={(e) =>
                          handleVariantChange(
                            idx,
                            "priceOverride",
                            e.target.value
                          )
                        }
                        placeholder="Base"
                        className="w-20 rounded border border-stone-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Variant ${idx + 1} stock quantity`}
                        value={variant.availableQuantity}
                        onChange={(e) =>
                          handleVariantChange(
                            idx,
                            "availableQuantity",
                            e.target.value
                          )
                        }
                        className="w-16 rounded border border-stone-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Variant ${idx + 1} low stock threshold`}
                        value={variant.lowStockThreshold}
                        onChange={(e) =>
                          handleVariantChange(
                            idx,
                            "lowStockThreshold",
                            e.target.value
                          )
                        }
                        className="w-16 rounded border border-stone-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      <button
                        type="button"
                        disabled={variants.length <= 1}
                        onClick={() => handleRemoveVariant(idx)}
                        aria-label={`Remove variant ${idx + 1}`}
                        className="inline-flex min-h-10 min-w-10 items-center justify-center rounded p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30 sm:min-h-0 sm:min-w-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

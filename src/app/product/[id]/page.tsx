"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Minus,
  Plus,
  ShoppingBag,
  ShieldCheck,
  Truck,
} from "lucide-react";
import {
  cartItemKey,
  maxUnitsForMeters,
  useCart,
} from "@/context/CartContext";
import { formatCurrency } from "@/lib/format";
import { StorefrontProduct } from "@/services/catalogService";
import {
  getEffectiveUnitPrice,
  storefrontService,
} from "@/services/storefrontService";
import {
  metersForOption,
  ProductColor,
  purchaseOptionLabel,
  PurchaseOption,
  StoreContent,
  SUIT_METERS,
  SUIT_WAISTCOAT_METERS,
} from "@/types/domain";
import { ProductCard } from "@/components/store/ProductCard";

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { addItem } = useCart();

  const [product, setProduct] = useState<StorefrontProduct | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<StorefrontProduct[]>(
    []
  );
  const [storeContent, setStoreContent] = useState<StoreContent | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedOption, setSelectedOption] = useState<PurchaseOption>("suit");
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let active = true;
    storefrontService
      .getPublishedProductById(params.id)
      .then(({ product: p, relatedProducts: rel, storeContent: sc }) => {
        if (!active) return;
        setProduct(p);
        setRelatedProducts(rel);
        setStoreContent(sc);
        setSelectedImageIdx(0);
        setQuantity(1);
        setSelectedColor(p?.colors[0] ?? null);
        setSelectedOption("suit");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="h-96 animate-pulse rounded-3xl bg-stone-200" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-stone-900">
          Product Unavailable
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          This item is currently archived or unavailable in the storefront.
        </p>
        <Link
          href="/catalog"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Catalog
        </Link>
      </div>
    );
  }

  const activeImage =
    product.images[selectedImageIdx] ??
    product.images.find((i) => i.isPrimary) ??
    product.images[0];

  const unitPrice = getEffectiveUnitPrice(product);
  const metersPerUnit = metersForOption(selectedOption);
  const maxUnits = maxUnitsForMeters(product.stockMeters, metersPerUnit);
  const isAvailable = maxUnits > 0;
  const needsColor = product.colors.length > 0 && !selectedColor;

  const lowStockThresholdMeters =
    (product.stockTotalMeters * product.lowStockThresholdPercent) / 100;
  const isLowStock =
    product.stockMeters > 0 && product.stockMeters <= lowStockThresholdMeters;

  const handleSelectOption = (option: PurchaseOption) => {
    setSelectedOption(option);
    setQuantity(1);
  };

  const handleAddToCart = (goToCart: boolean) => {
    if (!isAvailable || needsColor) return;
    const result = addItem({
      itemKey: cartItemKey(
        product.id,
        selectedColor?.name,
        selectedOption
      ),
      productId: product.id,
      productName: product.name,
      itemLabel: selectedColor
        ? `${selectedColor.name} · ${purchaseOptionLabel(selectedOption)}`
        : purchaseOptionLabel(selectedOption),
      sku: product.sku,
      colorName: selectedColor?.name,
      colorHex: selectedColor?.hex,
      purchaseOption: selectedOption,
      metersPerUnit,
      imageUrl: activeImage?.url ?? "",
      imageAlt: activeImage?.alt ?? product.name,
      unitPrice,
      quantity: Math.min(quantity, maxUnits),
      stockMeters: product.stockMeters,
    });
    if (result.ok && goToCart) {
      router.push("/cart");
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6">
      <div>
        <Link
          href="/catalog"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-emerald-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Catalog
        </Link>
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        {/* Image Gallery */}
        <div className="space-y-3">
          <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white">
            {activeImage ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={activeImage.url}
                alt={activeImage.alt}
                className="aspect-square w-full object-cover"
              />
            ) : null}
          </div>

          {product.images.length > 1 ? (
            <div className="flex flex-wrap gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  aria-label={`View image ${idx + 1}: ${img.alt}`}
                  className={`overflow-hidden rounded-xl border-2 transition ${
                    selectedImageIdx === idx
                      ? "border-emerald-800"
                      : "border-stone-200 opacity-75 hover:opacity-100"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.alt}
                    className="h-20 w-20 object-cover"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Product Details & Option Selection */}
        <div className="space-y-6">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              {product.categoryName}
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
              {product.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="text-2xl font-bold text-stone-900">
                {formatCurrency(unitPrice)}
              </span>
              {product.salePrice ? (
                <span className="text-sm text-stone-400 line-through">
                  {formatCurrency(product.basePrice)}
                </span>
              ) : null}
              <span className="font-mono text-xs text-stone-500">
                SKU: {product.sku}
              </span>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-stone-700">
            {product.description}
          </p>

          {/* Available Colors with codes */}
          {product.colors.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-stone-800">
                Color:{" "}
                <span className="font-normal text-stone-600">
                  {selectedColor?.name ?? "Select a color"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => {
                  const active = selectedColor?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        active
                          ? "border-emerald-800 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-800"
                          : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-stone-300"
                        style={{ backgroundColor: c.hex }}
                      />
                      {c.name}
                    </button>
                  );
                })}
              </div>
              {/* Color codes shown to the customer */}
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-500">
                {product.colors.map((c) => (
                  <li key={c.id} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-stone-300"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="font-medium text-stone-600">
                      {c.name}
                    </span>
                    <span className="font-mono">{c.hex}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Suit / Suit + Waistcoat Selector */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-stone-800">
              Fabric Option:{" "}
              <span className="font-normal text-stone-600">
                {purchaseOptionLabel(selectedOption)} ({metersPerUnit}m)
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleSelectOption("suit")}
                aria-pressed={selectedOption === "suit"}
                className={`min-w-[120px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  selectedOption === "suit"
                    ? "border-emerald-800 bg-emerald-900 text-white"
                    : "border-stone-300 bg-white text-stone-800 hover:border-emerald-700"
                }`}
              >
                Suit ({SUIT_METERS}m)
              </button>
              {product.waistcoatEnabled ? (
                <button
                  type="button"
                  onClick={() => handleSelectOption("suit_waistcoat")}
                  aria-pressed={selectedOption === "suit_waistcoat"}
                  className={`min-w-[180px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    selectedOption === "suit_waistcoat"
                      ? "border-emerald-800 bg-emerald-900 text-white"
                      : "border-stone-300 bg-white text-stone-800 hover:border-emerald-700"
                  }`}
                >
                  Suit with Waistcoat ({SUIT_WAISTCOAT_METERS}m)
                </button>
              ) : null}
            </div>
            <p className="text-[11px] text-stone-500">
              Unstitched fabric — a suit uses {SUIT_METERS} meters
              {product.waistcoatEnabled
                ? `; adding a waistcoat uses ${SUIT_WAISTCOAT_METERS} meters total`
                : ""}
              .
            </p>
          </div>

          {/* Stock Status Indicator (meters + low-stock warning) */}
          <div className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs">
            {product.stockMeters <= 0 ? (
              <span className="font-semibold text-rose-700">
                Out of Stock — This fabric is currently unavailable.
              </span>
            ) : isLowStock ? (
              <span className="font-semibold text-amber-800">
                Low Stock Warning — Only {product.stockMeters}m of fabric
                remaining. Order soon to avoid disappointment.
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                <Check className="h-3.5 w-3.5" />
                In Stock — {product.stockMeters}m fabric available
              </span>
            )}
          </div>

          {/* Quantity & Add to Cart */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="inline-flex items-center rounded-xl border border-stone-300 bg-white">
              <button
                type="button"
                disabled={!isAvailable || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="inline-flex min-h-11 min-w-11 items-center justify-center p-2.5 text-stone-700 hover:bg-stone-100 disabled:opacity-40 sm:min-h-0 sm:min-w-0"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span
                aria-label="Selected quantity"
                className="min-w-[36px] text-center text-sm font-semibold tabular-nums"
              >
                {isAvailable ? quantity : 0}
              </span>
              <button
                type="button"
                disabled={!isAvailable || quantity >= maxUnits}
                onClick={() => setQuantity((q) => Math.min(maxUnits, q + 1))}
                aria-label="Increase quantity"
                className="inline-flex min-h-11 min-w-11 items-center justify-center p-2.5 text-stone-700 hover:bg-stone-100 disabled:opacity-40 sm:min-h-0 sm:min-w-0"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!isAvailable || needsColor}
              onClick={() => handleAddToCart(false)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-900 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
            >
              <ShoppingBag className="h-4 w-4" />
              {!isAvailable
                ? "Out of Stock"
                : needsColor
                  ? "Select a Color"
                  : "Add to Cart"}
            </button>

            <button
              type="button"
              disabled={!isAvailable || needsColor}
              onClick={() => handleAddToCart(true)}
              className="rounded-xl border border-emerald-900 bg-white px-4 py-3 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:border-stone-200 disabled:text-stone-400"
            >
              Buy Now
            </button>
          </div>

          {/* Policy Highlights */}
          <div className="space-y-2 border-t border-stone-200 pt-4 text-xs text-stone-600">
            <div className="flex items-start gap-2">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
              <span>
                {storeContent?.shippingInfo ??
                  "Flat Rs 250 nationwide shipping; free above Rs 10,000."}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-800" />
              <span>
                {storeContent?.returnPolicy ??
                  "7-day exchange or return on unused garments with tags."}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 ? (
        <section className="space-y-4 border-t border-stone-200 pt-10">
          <h2 className="text-xl font-bold text-stone-900">
            More from {product.categoryName}
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

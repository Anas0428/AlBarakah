"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Minus,
  Plus,
  Ruler,
  ShoppingBag,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatCurrency } from "@/lib/format";
import { ProductWithVariants } from "@/services/catalogService";
import {
  getEffectiveUnitPrice,
  storefrontService,
} from "@/services/storefrontService";
import { ProductVariant, StoreContent } from "@/types/domain";
import { Modal } from "@/components/ui/Primitives";
import { ProductCard } from "@/components/store/ProductCard";

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { addItem } = useCart();

  const [product, setProduct] = useState<ProductWithVariants | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<ProductWithVariants[]>(
    []
  );
  const [storeContent, setStoreContent] = useState<StoreContent | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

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
        if (p && p.variants.length > 0) {
          const firstAvailable =
            p.variants.find((v) => v.availableQuantity > 0) ?? p.variants[0];
          setSelectedVariantId(firstAvailable.id);
        }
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

  const selectedVariant: ProductVariant | undefined =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];

  const activeImage =
    product.images[selectedImageIdx] ??
    product.images.find((i) => i.isPrimary) ??
    product.images[0];

  const unitPrice = getEffectiveUnitPrice(product, selectedVariant);
  const maxStock = selectedVariant?.availableQuantity ?? 0;
  const isAvailable = maxStock > 0;

  const uniqueSizes = Array.from(new Set(product.variants.map((v) => v.size)));
  const uniqueColors = Array.from(
    new Map(
      product.variants.map((v) => [
        v.color,
        { color: v.color, hex: v.colorHex || "#64748b" },
      ])
    ).values()
  );

  const handleSelectSize = (size: string) => {
    const exactMatch = product.variants.find(
      (v) => v.size === size && v.color === selectedVariant?.color
    );
    const fallback = product.variants.find((v) => v.size === size);
    const next = exactMatch ?? fallback;
    if (next) {
      setSelectedVariantId(next.id);
      setQuantity(1);
    }
  };

  const handleSelectColor = (color: string) => {
    const exactMatch = product.variants.find(
      (v) => v.color === color && v.size === selectedVariant?.size
    );
    const fallback = product.variants.find((v) => v.color === color);
    const next = exactMatch ?? fallback;
    if (next) {
      setSelectedVariantId(next.id);
      setQuantity(1);
    }
  };

  const handleAddToCart = (goToCart: boolean) => {
    if (!selectedVariant || !isAvailable) return;
    const result = addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      productName: product.name,
      variantLabel: `${selectedVariant.size} / ${selectedVariant.color}`,
      sku: selectedVariant.sku,
      size: selectedVariant.size,
      color: selectedVariant.color,
      imageUrl: activeImage?.url ?? "/images/products/emerald-lawn.svg",
      imageAlt: activeImage?.alt ?? product.name,
      unitPrice,
      quantity: Math.min(quantity, maxStock),
      maxStock,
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

        {/* Product Details & Variant Selection */}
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
              {product.salePrice && !selectedVariant?.priceOverride ? (
                <span className="text-sm text-stone-400 line-through">
                  {formatCurrency(product.basePrice)}
                </span>
              ) : null}
              {selectedVariant ? (
                <span className="font-mono text-xs text-stone-500">
                  SKU: {selectedVariant.sku}
                </span>
              ) : null}
            </div>
          </div>

          <p className="text-sm leading-relaxed text-stone-700">
            {product.description}
          </p>

          {/* Color Selector */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-stone-800">
              Color:{" "}
              <span className="font-normal text-stone-600">
                {selectedVariant?.color}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {uniqueColors.map((c) => {
                const active = selectedVariant?.color === c.color;
                return (
                  <button
                    key={c.color}
                    type="button"
                    onClick={() => handleSelectColor(c.color)}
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
                    {c.color}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector + Size Guide */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-stone-800">
                Size:{" "}
                <span className="font-normal text-stone-600">
                  {selectedVariant?.size}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
              >
                <Ruler className="h-3.5 w-3.5" /> Size Guide
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {uniqueSizes.map((size) => {
                const matchingVariant = product.variants.find(
                  (v) => v.size === size && v.color === selectedVariant?.color
                );
                const anyVariantForSize =
                  matchingVariant ??
                  product.variants.find((v) => v.size === size);
                const out = !anyVariantForSize || anyVariantForSize.availableQuantity <= 0;
                const active = selectedVariant?.size === size;

                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => handleSelectSize(size)}
                    aria-pressed={active}
                    className={`min-w-[52px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? "border-emerald-800 bg-emerald-900 text-white"
                        : out
                          ? "border-stone-200 bg-stone-100 text-stone-400 line-through"
                          : "border-stone-300 bg-white text-stone-800 hover:border-emerald-700"
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stock Status Indicator */}
          {selectedVariant ? (
            <div className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs">
              {selectedVariant.availableQuantity <= 0 ? (
                <span className="font-semibold text-rose-700">
                  Out of Stock — This size/color combination cannot be ordered
                  right now.
                </span>
              ) : selectedVariant.availableQuantity <=
                selectedVariant.lowStockThreshold ? (
                <span className="font-semibold text-amber-800">
                  Low Stock — Only {selectedVariant.availableQuantity} unit(s)
                  remaining.
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                  In Stock ({selectedVariant.availableQuantity} available)
                </span>
              )}
            </div>
          ) : null}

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
                disabled={!isAvailable || quantity >= maxStock}
                onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                aria-label="Increase quantity"
                className="inline-flex min-h-11 min-w-11 items-center justify-center p-2.5 text-stone-700 hover:bg-stone-100 disabled:opacity-40 sm:min-h-0 sm:min-w-0"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!isAvailable}
              onClick={() => handleAddToCart(false)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-900 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
            >
              <ShoppingBag className="h-4 w-4" />
              {isAvailable ? "Add to Cart" : "Variant Unavailable"}
            </button>

            <button
              type="button"
              disabled={!isAvailable}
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

      {/* Size Guide Modal */}
      <Modal
        open={sizeGuideOpen}
        onClose={() => setSizeGuideOpen(false)}
        title="Albarakah Textile — Size Guide (Inches)"
        subtitle="Standard stitched garment measurements. Slight 0.5-inch tolerance applies to hand-finished weaves."
        maxWidthClass="max-w-lg"
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-xs">
            <thead className="bg-stone-50 text-left font-semibold uppercase text-stone-600">
              <tr>
                <th className="px-3 py-2">Size</th>
                <th className="px-3 py-2">Chest</th>
                <th className="px-3 py-2">Shoulder</th>
                <th className="px-3 py-2">Shirt Length</th>
                <th className="px-3 py-2">Trouser Length</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              <tr>
                <td className="px-3 py-2 font-semibold">S</td>
                <td className="px-3 py-2">19&quot;</td>
                <td className="px-3 py-2">14.5&quot;</td>
                <td className="px-3 py-2">38&quot;</td>
                <td className="px-3 py-2">37&quot;</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-semibold">M</td>
                <td className="px-3 py-2">20.5&quot;</td>
                <td className="px-3 py-2">15.5&quot;</td>
                <td className="px-3 py-2">39&quot;</td>
                <td className="px-3 py-2">38&quot;</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-semibold">L</td>
                <td className="px-3 py-2">22&quot;</td>
                <td className="px-3 py-2">16.5&quot;</td>
                <td className="px-3 py-2">40&quot;</td>
                <td className="px-3 py-2">39&quot;</td>
              </tr>
              <tr>
                <td className="px-3 py-2 font-semibold">XL</td>
                <td className="px-3 py-2">24&quot;</td>
                <td className="px-3 py-2">17.5&quot;</td>
                <td className="px-3 py-2">41&quot;</td>
                <td className="px-3 py-2">40&quot;</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
}

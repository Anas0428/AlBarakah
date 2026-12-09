"use client";

import React from "react";
import Link from "next/link";
import { formatCurrency } from "@/lib/format";
import { StorefrontProduct } from "@/services/catalogService";

export function ProductCard({ product }: { product: StorefrontProduct }) {
  const primaryImage =
    product.images.find((i) => i.isPrimary) ?? product.images[0];
  const hasStock = product.stockMeters > 0;
  const uniqueColors = product.colors.slice(0, 4);

  const discountPct =
    product.salePrice && product.basePrice > product.salePrice
      ? Math.round(
          ((product.basePrice - product.salePrice) / product.basePrice) * 100
        )
      : 0;

  return (
    <Link
      href={`/product/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs transition hover:-translate-y-0.5 hover:border-emerald-700/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-emerald-800"
    >
      <div className="relative aspect-square overflow-hidden bg-stone-100">
        {primaryImage ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={primaryImage.url}
            alt={primaryImage.alt}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-103"
          />
        ) : null}

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {discountPct > 0 ? (
            <span className="rounded-full bg-rose-700 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
              -{discountPct}%
            </span>
          ) : null}
          {!hasStock ? (
            <span className="rounded-full bg-stone-900/85 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              Sold Out
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wider text-emerald-800">
            {product.categoryName}
          </div>
          <h3 className="mt-1 line-clamp-2 text-sm font-semibold text-stone-900 group-hover:text-emerald-900">
            {product.name}
          </h3>
        </div>

        <div className="mt-3 flex items-end justify-between gap-2 pt-2">
          <div>
            {product.salePrice ? (
              <div className="flex items-baseline gap-2">
                <span className="text-sm font-bold text-stone-900">
                  {formatCurrency(product.salePrice)}
                </span>
                <span className="text-xs text-stone-400 line-through">
                  {formatCurrency(product.basePrice)}
                </span>
              </div>
            ) : (
              <span className="text-sm font-bold text-stone-900">
                {formatCurrency(product.basePrice)}
              </span>
            )}
          </div>

          <div
            className="flex items-center gap-1"
            aria-label={`Available colors: ${product.colors.map((c) => c.name).join(", ")}`}
          >
            {uniqueColors.map((c) => (
              <span
                key={c.id}
                title={c.name}
                className="h-3.5 w-3.5 rounded-full border border-stone-300"
                style={{ backgroundColor: c.hex }}
              />
            ))}
            {product.colors.length > 4 ? (
              <span className="text-[10px] text-stone-400">
                +{product.colors.length - 4}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </Link>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
} from "lucide-react";
import { maxUnitsForMeters, useCart } from "@/context/CartContext";
import { formatCurrency } from "@/lib/format";
import {
  calculateDeliveryFee,
  FREE_SHIPPING_THRESHOLD,
  PromoValidationResult,
  storefrontService,
} from "@/services/storefrontService";

export default function StoreCartPage() {
  const {
    items,
    promoCode,
    subtotal,
    totalMeters,
    updateQuantity,
    removeItem,
    setPromoCode,
    notifyStore,
  } = useCart();

  const [promoInput, setPromoInput] = useState(promoCode);
  const [promoResult, setPromoResult] = useState<PromoValidationResult | null>(
    null
  );

  useEffect(() => {
    if (!promoCode || subtotal <= 0) return;
    let active = true;
    storefrontService
      .validatePromotionCode(promoCode, subtotal)
      .then((res) => {
        if (active) setPromoResult(res);
      });
    return () => {
      active = false;
    };
  }, [promoCode, subtotal]);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await storefrontService.validatePromotionCode(
      promoInput,
      subtotal
    );
    setPromoResult(res);
    if (res.valid) {
      setPromoCode(res.code);
      notifyStore(res.message);
    } else {
      setPromoCode("");
      notifyStore(res.message, "error");
    }
  };

  const handleClearPromo = () => {
    setPromoInput("");
    setPromoCode("");
    setPromoResult(null);
  };

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-stone-100 text-stone-500">
          <ShoppingBag className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-stone-900">
          Your shopping cart is empty
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Explore our embroidered lawn, kurtas, trousers, and winter weaves to
          begin your order.
        </p>
        <Link
          href="/catalog"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-900 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Browse Catalog <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const discountAmount = promoResult?.valid ? promoResult.discountAmount : 0;
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const deliveryFee = calculateDeliveryFee(afterDiscount);
  const estimatedTotal = afterDiscount + deliveryFee;
  const remainingForFreeShipping = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD - afterDiscount
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          Shopping Cart
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Review your selected colors, fabric options, and quantities before
          WhatsApp checkout.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Cart Line Items */}
        <div className="space-y-3 lg:col-span-2">
          {items.map((item) => {
            const maxUnits = maxUnitsForMeters(
              item.stockMeters,
              item.metersPerUnit
            );
            return (
            <div
              key={item.itemKey}
              className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.imageUrl}
                alt={item.imageAlt}
                className="h-24 w-24 shrink-0 rounded-xl border border-stone-200 object-cover"
              />

              <div className="min-w-0 flex-1">
                <Link
                  href={`/product/${item.productId}`}
                  className="text-sm font-semibold text-stone-900 hover:text-emerald-800"
                >
                  {item.productName}
                </Link>
                <div className="mt-1 text-xs text-stone-600">
                  Option: <strong>{item.itemLabel}</strong> ·{" "}
                  <span className="font-mono text-stone-500">{item.sku}</span>
                </div>
                <div className="mt-1 text-xs font-medium text-stone-700">
                  {formatCurrency(item.unitPrice)} each ·{" "}
                  <span className="text-stone-500">
                    {item.quantity * item.metersPerUnit}m fabric ·{" "}
                    {item.stockMeters}m in stock
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="inline-flex items-center rounded-xl border border-stone-300 bg-white">
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(item.itemKey, item.quantity - 1)
                    }
                    aria-label={`Decrease quantity of ${item.productName}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center p-2 text-stone-600 hover:bg-stone-100 sm:min-h-0 sm:min-w-0"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[30px] text-center text-xs font-semibold tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    disabled={item.quantity >= maxUnits}
                    onClick={() =>
                      updateQuantity(item.itemKey, item.quantity + 1)
                    }
                    aria-label={`Increase quantity of ${item.productName}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center p-2 text-stone-600 hover:bg-stone-100 disabled:opacity-40 sm:min-h-0 sm:min-w-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="w-24 text-right text-sm font-bold tabular-nums text-stone-900">
                  {formatCurrency(item.unitPrice * item.quantity)}
                </div>

                <button
                  type="button"
                  onClick={() => removeItem(item.itemKey)}
                  aria-label={`Remove ${item.productName} from cart`}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-700 sm:min-h-0 sm:min-w-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            );
          })}
        </div>

        {/* Summary & Promo Box */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
            <h2 className="text-base font-semibold text-stone-900">
              Order Summary
            </h2>

            {/* Promo Code Form */}
            <form onSubmit={handleApplyPromo} className="mt-4 space-y-2">
              <label
                htmlFor="cart-promo"
                className="block text-xs font-medium text-stone-700"
              >
                Discount Code (e.g., WELCOME10)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-400" />
                  <input
                    id="cart-promo"
                    type="text"
                    value={promoInput}
                    onChange={(e) =>
                      setPromoInput(e.target.value.toUpperCase())
                    }
                    placeholder="ENTER CODE"
                    className="w-full rounded-lg border border-stone-300 py-1.5 pl-8 pr-2 font-mono text-xs uppercase"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                >
                  Apply
                </button>
              </div>

              {promoResult ? (
                <div
                  className={`flex items-center justify-between text-[11px] ${
                    promoResult.valid ? "text-emerald-800" : "text-rose-700"
                  }`}
                >
                  <span>{promoResult.message}</span>
                  {promoResult.valid ? (
                    <button
                      type="button"
                      onClick={handleClearPromo}
                      className="underline"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              ) : null}
            </form>

            <div className="mt-5 space-y-2 border-t border-stone-200 pt-4 text-xs">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span>
                <span className="font-medium text-stone-900">
                  {formatCurrency(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>Total Fabric</span>
                <span className="font-medium text-stone-900">
                  {totalMeters}m
                </span>
              </div>
              {discountAmount > 0 ? (
                <div className="flex justify-between text-emerald-800">
                  <span>Discount ({promoResult?.code})</span>
                  <span>-{formatCurrency(discountAmount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-stone-600">
                <span>Estimated Delivery</span>
                <span className="font-medium text-stone-900">
                  {deliveryFee === 0 ? "Free" : formatCurrency(deliveryFee)}
                </span>
              </div>
              {remainingForFreeShipping > 0 ? (
                <p className="rounded-lg bg-stone-50 px-2.5 py-1.5 text-[11px] text-stone-600">
                  Add {formatCurrency(remainingForFreeShipping)} more for free
                  nationwide delivery.
                </p>
              ) : null}
              <div className="flex justify-between border-t border-stone-200 pt-3 text-base font-bold text-stone-900">
                <span>Estimated Total</span>
                <span>{formatCurrency(estimatedTotal)}</span>
              </div>
            </div>

            <Link
              href="/checkout"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800"
            >
              Proceed to WhatsApp Checkout
              <ArrowRight className="h-4 w-4" />
            </Link>

            <p className="mt-3 text-center text-[11px] text-stone-500">
              No online card payment or account registration required.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

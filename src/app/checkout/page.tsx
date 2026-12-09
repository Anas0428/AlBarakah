"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, MessageCircle, ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatCurrency } from "@/lib/format";
import {
  buildFormattedWhatsAppMessage,
  calculateDeliveryFee,
  storefrontService,
} from "@/services/storefrontService";

export default function StoreCheckoutPage() {
  const router = useRouter();
  const { items, promoCode, subtotal, clearCart, notifyStore } = useCart();

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Lahore");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!promoCode || subtotal <= 0) {
      return;
    }
    let active = true;
    storefrontService
      .validatePromotionCode(promoCode, subtotal)
      .then((res) => {
        if (active) setDiscountAmount(res.valid ? res.discountAmount : 0);
      });
    return () => {
      active = false;
    };
  }, [promoCode, subtotal]);

  const effectiveDiscount = promoCode && subtotal > 0 ? discountAmount : 0;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShoppingBag className="mx-auto h-10 w-10 text-stone-400" />
        <h1 className="mt-4 text-xl font-bold text-stone-900">
          Your cart is empty
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Add an item to your cart before starting WhatsApp checkout.
        </p>
        <Link
          href="/catalog"
          className="mt-5 inline-flex rounded-xl bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Browse Catalog
        </Link>
      </div>
    );
  }

  const deliveryFee = calculateDeliveryFee(
    Math.max(0, subtotal - effectiveDiscount)
  );
  const totalAmount = Math.max(0, subtotal - effectiveDiscount + deliveryFee);

  const previewMessage = buildFormattedWhatsAppMessage({
    orderNumber: "ALB-2026-NEW",
    customerName: customerName.trim() || "[Your Name]",
    phone: phone.trim() || "[Your Phone]",
    deliveryAddress: deliveryAddress.trim() || "[Your Delivery Address]",
    city: city.trim() || "[City]",
    orderNotes,
    items: items.map((i) => ({
      productName: i.productName,
      itemLabel: i.itemLabel,
      sku: i.sku,
      quantity: i.quantity,
      meters: i.quantity * i.metersPerUnit,
      unitPrice: i.unitPrice,
    })),
    subtotal,
    discountAmount: effectiveDiscount,
    promotionCode: effectiveDiscount > 0 ? promoCode : undefined,
    deliveryFee,
    totalAmount,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const receipt = await storefrontService.submitWhatsAppOrder({
        customerName,
        phone,
        deliveryAddress,
        city,
        orderNotes,
        promotionCode: effectiveDiscount > 0 ? promoCode : undefined,
        items: items.map((i) => ({
          productId: i.productId,
          colorName: i.colorName,
          colorHex: i.colorHex,
          purchaseOption: i.purchaseOption,
          quantity: i.quantity,
        })),
      });
      clearCart();
      notifyStore(
        `Order ${receipt.order.orderNumber} prepared for WhatsApp confirmation!`
      );
      router.push(
        `/order-confirmation?orderNumber=${encodeURIComponent(
          receipt.order.orderNumber
        )}`
      );
    } catch (err) {
      notifyStore(
        err instanceof Error ? err.message : "Could not submit order.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <Link
          href="/cart"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-emerald-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Cart
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          WhatsApp Checkout
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Enter your delivery details below. No account registration or advance
          online payment is required.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-5">
        {/* Customer Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs lg:col-span-3"
        >
          <h2 className="text-base font-semibold text-stone-900">
            Contact &amp; Delivery Details
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="co-name"
                className="block text-xs font-medium text-stone-700"
              >
                Full Name *
              </label>
              <input
                id="co-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g., Ayesha Siddiqui"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-emerald-800 focus:outline-hidden"
              />
            </div>

            <div>
              <label
                htmlFor="co-phone"
                className="block text-xs font-medium text-stone-700"
              >
                WhatsApp / Phone Number *
              </label>
              <input
                id="co-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 1234567"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-emerald-800 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="co-city"
                className="block text-xs font-medium text-stone-700"
              >
                City *
              </label>
              <input
                id="co-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Lahore"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-emerald-800 focus:outline-hidden"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="co-address"
                className="block text-xs font-medium text-stone-700"
              >
                Full Delivery Address *
              </label>
              <input
                id="co-address"
                type="text"
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="House / Flat #, Street, Sector / Block"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-emerald-800 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="co-notes"
              className="block text-xs font-medium text-stone-700"
            >
              Order Notes (Optional)
            </label>
            <textarea
              id="co-notes"
              rows={2}
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="Preferred delivery timing, gift wrap request, or sizing note..."
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-emerald-800 focus:outline-hidden"
            />
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-600">
            By submitting, your order summary is logged for our team and
            prepared as a WhatsApp message so we can confirm availability,
            delivery charges, and Cash on Delivery / IBFT options.
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-5 py-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-50"
          >
            <MessageCircle className="h-4 w-4" />
            {submitting
              ? "Preparing WhatsApp Order..."
              : "Prepare WhatsApp Order & Continue"}
          </button>
        </form>

        {/* Live Order Summary & WhatsApp Message Preview */}
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-semibold text-stone-900">
              Order Items ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
            <ul className="mt-3 divide-y divide-stone-100 text-xs">
              {items.map((item) => (
                <li
                  key={item.itemKey}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-stone-900">
                      {item.productName}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      {item.itemLabel} × {item.quantity} (
                      {item.quantity * item.metersPerUnit}m)
                    </div>
                  </div>
                  <div className="shrink-0 font-semibold tabular-nums text-stone-900">
                    {formatCurrency(item.unitPrice * item.quantity)}
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-3 space-y-1 border-t border-stone-200 pt-3 text-xs">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              {effectiveDiscount > 0 ? (
                <div className="flex justify-between text-emerald-800">
                  <span>Discount ({promoCode})</span>
                  <span>-{formatCurrency(effectiveDiscount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-stone-600">
                <span>Estimated Delivery</span>
                <span>
                  {deliveryFee === 0 ? "Free" : formatCurrency(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between pt-1 text-sm font-bold text-stone-900">
                <span>Total</span>
                <span>{formatCurrency(totalAmount)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-950">
              <MessageCircle className="h-4 w-4 text-emerald-800" />
              Formatted WhatsApp Message Preview
            </div>
            <pre className="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl border border-emerald-200 bg-white p-3 font-sans text-[11px] leading-relaxed text-stone-700">
              {previewMessage}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

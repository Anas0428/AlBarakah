"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { formatCurrency } from "@/lib/format";
import {
  storefrontService,
  WhatsAppOrderReceipt,
} from "@/services/storefrontService";

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("orderNumber") ?? "";

  const [receipt, setReceipt] = useState<WhatsAppOrderReceipt | null>(null);
  const [loading, setLoading] = useState(Boolean(orderNumber));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!orderNumber) {
      return;
    }
    let active = true;
    storefrontService
      .getOrderConfirmationByNumber(orderNumber)
      .then((res) => {
        if (active) {
          setReceipt(res);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [orderNumber]);

  const handleCopyMessage = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.formattedMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API fallback ignored
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="h-72 animate-pulse rounded-3xl bg-stone-200" />
      </div>
    );
  }

  if (!receipt) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-stone-900">
          Order Reference Not Found
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          We could not locate that order summary. You can continue browsing our
          catalog.
        </p>
        <Link
          href="/store/catalog"
          className="mt-5 inline-flex rounded-xl bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Return to Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      {/* Confirmation Banner */}
      <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Order Ref: {receipt.order.orderNumber}
            </span>
            <h1 className="mt-0.5 text-2xl font-bold text-stone-900">
              Order Summary Ready for WhatsApp
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              Thank you, <strong>{receipt.customer.name}</strong>. Send the
              message below to our WhatsApp order desk ({receipt.whatsappPhone}
              ). Albarakah Textile will confirm stock availability, delivery
              charges, and final order details before dispatch.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={receipt.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            Send Order on WhatsApp
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={handleCopyMessage}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-medium text-stone-800 hover:bg-stone-50"
          >
            <Copy className="h-4 w-4" />
            {copied ? "Message Copied" : "Copy Order Message"}
          </button>

          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-800" />
            View in Admin Orders
          </Link>
        </div>
      </div>

      {/* Order Summary Breakdown */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs">
        <h2 className="text-base font-semibold text-stone-900">
          Order Summary
        </h2>

        <div className="mt-4 grid gap-4 border-b border-stone-100 pb-4 text-xs sm:grid-cols-2">
          <div>
            <div className="font-semibold uppercase tracking-wider text-stone-500">
              Delivery To
            </div>
            <div className="mt-1 font-medium text-stone-900">
              {receipt.customer.name}
            </div>
            <div className="text-stone-600">{receipt.customer.phone}</div>
            <div className="text-stone-600">
              {receipt.customer.deliveryAddress}, {receipt.customer.city}
            </div>
          </div>
          <div>
            <div className="font-semibold uppercase tracking-wider text-stone-500">
              Next Steps
            </div>
            <ol className="mt-1 list-inside list-decimal space-y-1 text-stone-600">
              <li>Send your pre-filled order message via WhatsApp.</li>
              <li>Our staff verifies variant stock &amp; delivery slot.</li>
              <li>Pay via Cash on Delivery or verified bank transfer.</li>
            </ol>
          </div>
        </div>

        <table className="mt-4 min-w-full divide-y divide-stone-200 text-xs">
          <thead className="text-left font-semibold uppercase text-stone-500">
            <tr>
              <th className="py-2">Item</th>
              <th className="py-2">Qty</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {receipt.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5">
                  <div className="font-medium text-stone-900">
                    {item.productName}
                  </div>
                  <div className="text-[11px] text-stone-500">
                    {item.variantLabel} ·{" "}
                    <span className="font-mono">{item.sku}</span>
                  </div>
                </td>
                <td className="py-2.5 tabular-nums">{item.quantity}</td>
                <td className="py-2.5 text-right font-semibold tabular-nums">
                  {formatCurrency(item.quantity * item.unitPrice)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 space-y-1 border-t border-stone-200 pt-3 text-xs">
          <div className="flex justify-between text-stone-600">
            <span>Subtotal</span>
            <span>{formatCurrency(receipt.order.subtotal)}</span>
          </div>
          {receipt.order.discountAmount > 0 ? (
            <div className="flex justify-between text-emerald-800">
              <span>
                Discount{" "}
                {receipt.order.promotionCode
                  ? `(${receipt.order.promotionCode})`
                  : ""}
              </span>
              <span>-{formatCurrency(receipt.order.discountAmount)}</span>
            </div>
          ) : null}
          <div className="flex justify-between text-stone-600">
            <span>Estimated Delivery</span>
            <span>
              {receipt.order.deliveryFee === 0
                ? "Free"
                : formatCurrency(receipt.order.deliveryFee)}
            </span>
          </div>
          <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold text-stone-900">
            <span>Estimated Total</span>
            <span>{formatCurrency(receipt.order.totalAmount)}</span>
          </div>
        </div>
      </div>

      {/* Message Text Box */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          Formatted WhatsApp Message
        </h3>
        <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-stone-50 p-3.5 font-sans text-xs leading-relaxed text-stone-700">
          {receipt.formattedMessage}
        </pre>
      </div>
    </div>
  );
}

export default function OrderConfirmationPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-12">
          <div className="h-72 animate-pulse rounded-3xl bg-stone-200" />
        </div>
      }
    >
      <ConfirmationContent />
    </Suspense>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import {
  HelpCircle,
  Lock,
  MessageCircle,
  RefreshCw,
  Truck,
} from "lucide-react";
import { storefrontService } from "@/services/storefrontService";
import { StoreContent } from "@/types/domain";

export default function StorePoliciesPage() {
  const [content, setContent] = useState<StoreContent | null>(null);

  useEffect(() => {
    let active = true;
    storefrontService.getStoreContent().then((c) => {
      if (active) setContent(c);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          Delivery, Exchange &amp; Store Policies
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Clear guidelines on shipping, WhatsApp order confirmation, returns,
          and customer privacy.
        </p>
      </div>

      <div className="grid gap-6">
        <section
          id="shipping"
          className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs"
        >
          <div className="flex items-center gap-2.5">
            <Truck className="h-5 w-5 text-emerald-800" />
            <h2 className="text-lg font-semibold text-stone-900">
              Shipping &amp; Delivery Policy
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-stone-700">
            {content?.shippingInfo ??
              "Flat Rs 250 nationwide shipping on orders under Rs 10,000. Free delivery on orders Rs 10,000 and above."}
          </p>
        </section>

        <section
          id="returns"
          className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs"
        >
          <div className="flex items-center gap-2.5">
            <RefreshCw className="h-5 w-5 text-emerald-800" />
            <h2 className="text-lg font-semibold text-stone-900">
              Exchange &amp; Return Policy
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-stone-700">
            {content?.returnPolicy ??
              "Unused, unwashed items with original tags may be exchanged or returned within 7 days of delivery."}
          </p>
        </section>

        <section
          id="privacy"
          className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs"
        >
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-emerald-800" />
            <h2 className="text-lg font-semibold text-stone-900">
              Privacy &amp; Order Confirmation Notice
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-stone-700">
            We do not require customer account registration during checkout. Your
            name, phone number, and delivery address are used solely to verify
            stock availability via WhatsApp, dispatch your parcel, and provide
            after-sales exchange support.
          </p>
        </section>

        <section
          id="faq"
          className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs"
        >
          <div className="flex items-center gap-2.5">
            <HelpCircle className="h-5 w-5 text-emerald-800" />
            <h2 className="text-lg font-semibold text-stone-900">
              Frequently Asked Questions
            </h2>
          </div>
          <div className="mt-4 divide-y divide-stone-100">
            {(content?.faqs ?? []).map((faq) => (
              <div key={faq.id} className="py-3.5 first:pt-0 last:pb-0">
                <h3 className="text-sm font-semibold text-stone-900">
                  {faq.question}
                </h3>
                <p className="mt-1 text-sm text-stone-600">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6">
          <div className="flex items-center gap-2.5">
            <MessageCircle className="h-5 w-5 text-emerald-900" />
            <h2 className="text-base font-semibold text-emerald-950">
              Need Help with Sizing or Bulk Orders?
            </h2>
          </div>
          <p className="mt-2 text-xs text-emerald-900">
            WhatsApp Desk:{" "}
            <strong>{content?.whatsappOrderNumber ?? "+92 325 9082424"}</strong>{" "}
            · Phone:{" "}
            <strong>{content?.contactPhone ?? "+92 42 3576 1120"}</strong> ·
            Email:{" "}
            <strong>
              {content?.contactEmail ?? "albarakahtextiles.co@gmail.com"}
            </strong>
          </p>
        </section>
      </div>
    </div>
  );
}

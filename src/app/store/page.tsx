"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatCurrency } from "@/lib/format";
import {
  StorefrontHomeData,
  storefrontService,
} from "@/services/storefrontService";
import { ProductCard } from "@/components/store/ProductCard";

export default function StoreHomePage() {
  const { setPromoCode, notifyStore } = useCart();
  const [data, setData] = useState<StorefrontHomeData | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    storefrontService.getHomeData().then((home) => {
      if (active) setData(home);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleApplyPromo = (code: string) => {
    setPromoCode(code);
    setCopiedCode(code);
    notifyStore(`Promo code ${code} saved for your cart.`);
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  if (!data) {
    return (
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        <div className="h-72 animate-pulse rounded-3xl bg-stone-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-72 animate-pulse rounded-2xl bg-stone-200"
            />
          ))}
        </div>
      </div>
    );
  }

  const heroBanner = data.storeContent.banners.find((b) => b.isActive) ?? {
    id: "default-hero",
    title: "Timeless Pakistani Weaves & Seasonal Pret",
    subtitle:
      "Breathable lawn, embroidered chikankari, and tailored menswear delivered across Pakistan.",
    ctaLabel: "Shop Collection",
    targetSlug: "",
    isActive: true,
  };

  const secondaryBanners = data.storeContent.banners.filter(
    (b) => b.isActive && b.id !== heroBanner.id
  );

  return (
    <div className="space-y-14 pb-8">
      {/* Hero Banner */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-stone-900 px-6 py-12 text-white shadow-lg sm:px-12 sm:py-16">
          <div className="max-w-2xl space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium tracking-wide text-amber-200 ring-1 ring-white/20">
              <Sparkles className="h-3.5 w-3.5" />
              Albarakah Textile Official Storefront
            </span>
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
              {heroBanner.title}
            </h1>
            <p className="text-sm leading-relaxed text-emerald-100 sm:text-base">
              {heroBanner.subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={
                  heroBanner.targetSlug
                    ? `/store/catalog?collection=${heroBanner.targetSlug}`
                    : "/store/catalog"
                }
                className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-3 text-sm font-semibold text-emerald-950 transition hover:bg-amber-200"
              >
                {heroBanner.ctaLabel || "Browse Catalog"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/store/catalog"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-medium text-white transition hover:bg-white/20"
              >
                View All Products
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Value Props / WhatsApp Journey */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-4">
            <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-800" />
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                Quick WhatsApp Ordering
              </h2>
              <p className="mt-0.5 text-xs text-stone-600">
                No forced account registration — send your cart directly to our
                order desk on WhatsApp.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-4">
            <Truck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-800" />
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                Nationwide Delivery
              </h2>
              <p className="mt-0.5 text-xs text-stone-600">
                Flat Rs 250 shipping, or free delivery on orders Rs 10,000 and
                above.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-800" />
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                7-Day Easy Exchange
              </h2>
              <p className="mt-0.5 text-xs text-stone-600">
                Stock and final sizing confirmed with you prior to dispatch.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories & Collections */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
              Shop by Category
            </h2>
            <p className="mt-1 text-xs text-stone-600 sm:text-sm">
              Explore unstitched-inspired pret, menswear, trousers, and winter
              shawls.
            </p>
          </div>
          <Link
            href="/store/catalog"
            className="text-xs font-semibold text-emerald-900 hover:underline sm:text-sm"
          >
            All Categories →
          </Link>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {data.categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/store/catalog?category=${cat.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 transition hover:border-emerald-700 hover:bg-emerald-50/30"
            >
              <div>
                <h3 className="text-sm font-semibold text-stone-900 group-hover:text-emerald-900">
                  {cat.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs text-stone-500">
                  {cat.description}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                Browse <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
              Featured &amp; Best Sellers
            </h2>
            <p className="mt-1 text-xs text-stone-600 sm:text-sm">
              Signature Albarakah pieces loved by repeat customers.
            </p>
          </div>
          <Link
            href="/store/catalog"
            className="text-xs font-semibold text-emerald-900 hover:underline sm:text-sm"
          >
            Shop All →
          </Link>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {data.featuredProducts.slice(0, 4).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Promotional Banners & Discount Codes */}
      {data.activePromotions.length > 0 || secondaryBanners.length > 0 ? (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-6 sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                  Seasonal Offers
                </span>
                <h2 className="mt-1 text-xl font-bold text-stone-900 sm:text-2xl">
                  {secondaryBanners[0]?.title ??
                    "Exclusive Savings on Your Next Order"}
                </h2>
                <p className="mt-1 text-xs text-stone-700 sm:text-sm">
                  {secondaryBanners[0]?.subtitle ??
                    "Apply a code below to save automatically in your shopping cart."}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                {data.activePromotions.map((promo) => (
                  <div
                    key={promo.id}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-white px-4 py-3 shadow-2xs"
                  >
                    <div>
                      <div className="font-mono text-sm font-bold text-emerald-900">
                        {promo.code}
                      </div>
                      <div className="text-[11px] text-stone-600">
                        {promo.discountType === "percentage"
                          ? `${promo.discountValue}% off`
                          : `${formatCurrency(promo.discountValue)} off`}
                        {promo.minOrderAmount
                          ? ` · Min ${formatCurrency(promo.minOrderAmount)}`
                          : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyPromo(promo.code)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      {copiedCode === promo.code ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Saved
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Apply
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* New Arrivals */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
              New Arrivals
            </h2>
            <p className="mt-1 text-xs text-stone-600 sm:text-sm">
              Freshly added seasonal styles with live variant availability.
            </p>
          </div>
          <Link
            href="/store/catalog?collection=col-new-arrivals"
            className="text-xs font-semibold text-emerald-900 hover:underline sm:text-sm"
          >
            View New Arrivals →
          </Link>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {data.newArrivals.slice(0, 4).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  Info,
  Menu,
  MessageCircle,
  Shield,
  ShoppingBag,
  X,
  AlertCircle,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { storefrontService } from "@/services/storefrontService";
import { StoreContent } from "@/types/domain";

const STORE_NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/catalog", label: "Shop All" },
  { href: "/policies", label: "Shipping & Policies" },
];

export function StoreShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { totalItemCount, toasts, dismissStoreToast } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [storeContent, setStoreContent] = useState<StoreContent | null>(null);

  useEffect(() => {
    let active = true;
    storefrontService.getStoreContent().then((content) => {
      if (active) setStoreContent(content);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900">
      <a
        href="#store-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-900 focus:px-4 py-2 text-sm font-medium text-white"
      >
        Skip to store content
      </a>

      {/* Announcement Bar */}
      <div className="bg-emerald-950 px-4 py-2 text-center text-xs text-emerald-50">
        Free nationwide delivery on orders Rs 10,000+ · Order easily via{" "}
        <span className="font-semibold text-amber-200">
          WhatsApp Checkout
        </span>{" "}
        with Cash on Delivery
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open store menu"
              aria-expanded={mobileOpen}
              className="inline-flex items-center justify-center rounded-lg border border-stone-200 p-2 text-stone-700 hover:bg-stone-100 md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              href="/"
              className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-emerald-800"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-900 text-xs font-bold tracking-widest text-amber-100">
                AB
              </span>
              <div>
                <span className="block text-base font-semibold tracking-tight text-stone-900">
                  Albarakah Textile
                </span>
                <span className="hidden text-[11px] tracking-wide text-stone-500 sm:block">
                  Fine Pakistani Apparel &amp; Weaves
                </span>
              </div>
            </Link>
          </div>

          <nav
            aria-label="Storefront navigation"
            className="hidden items-center gap-6 md:flex"
          >
            {STORE_NAV_LINKS.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`text-sm font-medium transition ${
                    active
                      ? "text-emerald-900 underline decoration-emerald-700 decoration-2 underline-offset-8"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/cart"
              aria-label={`Shopping cart with ${totalItemCount} item(s)`}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Cart</span>
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-200 px-1.5 text-[11px] font-bold text-emerald-950">
                {totalItemCount}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Nav Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile storefront menu"
        >
          <div
            className="fixed inset-0 bg-stone-950/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col justify-between bg-white p-5 shadow-xl">
            <div>
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <span className="font-semibold text-stone-900">
                  Albarakah Textile
                </span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close store menu"
                  className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-4 space-y-1">
                {STORE_NAV_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-xl px-3 py-2.5 text-sm font-medium text-stone-800 hover:bg-stone-100"
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  href="/cart"
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-xl px-3 py-2.5 text-sm font-medium text-stone-800 hover:bg-stone-100"
                >
                  Shopping Cart ({totalItemCount})
                </Link>
              </nav>
            </div>

            <div className="space-y-2">
              <Link
                href="/manager"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-medium text-stone-700"
              >
                <Shield className="h-3.5 w-3.5 text-emerald-800" />
                Manager Portal
              </Link>
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-medium text-stone-700"
              >
                <Shield className="h-3.5 w-3.5 text-emerald-800" />
                Admin Portal
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* Main Content */}
      <main id="store-main-content" className="flex-1">
        {children}
      </main>

      {/* Storefront Footer */}
      <footer className="mt-16 border-t border-stone-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <div className="text-sm font-semibold text-stone-900">
              Albarakah Textile
            </div>
            <p className="mt-2 text-xs leading-relaxed text-stone-600">
              Curated seasonal lawn, embroidered pret, handloom khaddar, and
              tailored menswear delivered across Pakistan.
            </p>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Shop
            </div>
            <ul className="mt-3 space-y-2 text-xs text-stone-700">
              <li>
                <Link href="/catalog" className="hover:text-emerald-800">
                  All Collections
                </Link>
              </li>
              <li>
                <Link
                  href="/catalog?collection=col-new-arrivals"
                  className="hover:text-emerald-800"
                >
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link
                  href="/catalog?collection=col-seasonal"
                  className="hover:text-emerald-800"
                >
                  Winter Heritage &apos;26
                </Link>
              </li>
              <li>
                <Link href="/cart" className="hover:text-emerald-800">
                  Shopping Cart
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Customer Care
            </div>
            <ul className="mt-3 space-y-2 text-xs text-stone-700">
              <li>
                <Link href="/policies" className="hover:text-emerald-800">
                  Shipping &amp; Delivery Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/policies#returns"
                  className="hover:text-emerald-800"
                >
                  Exchange &amp; Return Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/policies#privacy"
                  className="hover:text-emerald-800"
                >
                  Privacy &amp; Order Confirmation
                </Link>
              </li>
              <li>
                <Link
                  href="/policies#faq"
                  className="hover:text-emerald-800"
                >
                  Frequently Asked Questions
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Contact &amp; WhatsApp Desk
            </div>
            <div className="mt-3 space-y-1.5 text-xs text-stone-600">
              <div className="flex items-center gap-1.5 font-medium text-emerald-900">
                <MessageCircle className="h-3.5 w-3.5" />
                <span>
                  WhatsApp: {storeContent?.whatsappOrderNumber ?? "+92 300 0845120"}
                </span>
              </div>
              <div>Phone: {storeContent?.contactPhone ?? "+92 42 3576 1120"}</div>
              <div>
                Email: {storeContent?.contactEmail ?? "orders@albarakahtextile.com"}
              </div>
              <div className="text-stone-500">
                {storeContent?.storeAddress ??
                  "Liberty Market Textile Arcade, Gulberg III, Lahore"}
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-stone-100 bg-stone-50 px-4 py-4 text-center text-[11px] text-stone-500">
          <span>© 2026 Albarakah Textile. Customer Storefront — WhatsApp Checkout Edition.</span>
          <span className="mx-2 text-stone-300">·</span>
          <Link href="/admin" className="hover:text-emerald-800">
            Admin
          </Link>
          <span className="mx-1.5 text-stone-300">·</span>
          <Link href="/manager" className="hover:text-emerald-800">
            Manager
          </Link>
        </div>
      </footer>

      {/* Storefront Toasts */}
      <div
        aria-live="polite"
        role="status"
        className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-lg ${
              toast.tone === "error"
                ? "border-rose-200 bg-rose-50 text-rose-900"
                : toast.tone === "info"
                  ? "border-stone-200 bg-white text-stone-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-950"
            }`}
          >
            {toast.tone === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            ) : toast.tone === "info" ? (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            )}
            <p className="flex-1 text-xs font-medium leading-relaxed">
              {toast.text}
            </p>
            <button
              type="button"
              onClick={() => dismissStoreToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Users,
  X,
} from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import {
  ADMIN_NAV_ITEMS,
  getPortalPrefix,
  ROLE_DEFINITIONS,
} from "@/lib/permissions";
import { AccessDenied, Badge } from "@/components/ui/Primitives";

const NAV_ICONS: Record<string, React.ReactNode> = {
  "": <LayoutDashboard className="h-4 w-4" />,
  "/catalog": <ShoppingBag className="h-4 w-4" />,
  "/inventory": <Boxes className="h-4 w-4" />,
  "/orders": <ClipboardList className="h-4 w-4" />,
  "/customers": <Users className="h-4 w-4" />,
  "/promotions": <Tag className="h-4 w-4" />,
  "/staff": <ShieldCheck className="h-4 w-4" />,
};

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const portalPrefix = getPortalPrefix(pathname);
  const isManagerPortal = portalPrefix === "/manager";

  const {
    currentUser,
    authLoading,
    role,
    logout,
    can,
    canAny,
    resetAllDemoData,
    toasts,
    dismissToast,
  } = useAdminAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && !currentUser) {
      router.replace(`${portalPrefix}/login`);
    }
  }, [authLoading, currentUser, portalPrefix, router]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const handleLogout = async () => {
    await logout();
    router.replace(`${portalPrefix}/login`);
    router.refresh();
  };

  const visibleNavItems = ADMIN_NAV_ITEMS.filter((item) => {
    if (isManagerPortal && item.href === "/staff") return false;
    return canAny(item.requiredAnyPermissions);
  });
  const roleDef = ROLE_DEFINITIONS[role];

  const managerPortalBlocked =
    isManagerPortal &&
    currentUser &&
    role !== "STORE_MANAGER" &&
    role !== "OWNER_SUPER_ADMIN";

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-emerald-800 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      {authLoading || !currentUser ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-stone-50">
          <div className="space-y-2 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-emerald-800 border-t-transparent" />
            <p className="text-xs font-medium text-stone-500">
              {authLoading
                ? "Verifying session..."
                : "Redirecting to sign in..."}
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside
          aria-label="Portal navigation"
          className="hidden w-64 shrink-0 flex-col border-r border-stone-200 bg-white lg:flex"
        >
          <SidebarContent
            pathname={pathname}
            portalPrefix={portalPrefix}
            visibleNavItems={visibleNavItems}
            roleLabel={roleDef.label}
            userName={currentUser?.name ?? "Staff"}
            userEmail={currentUser?.email ?? ""}
            badgeTone={roleDef.badgeTone}
            onLogout={handleLogout}
          />
        </aside>

        {/* Mobile Drawer Overlay */}
        {mobileMenuOpen ? (
          <div
            className="fixed inset-0 z-40 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
          >
            <div
              className="fixed inset-0 bg-stone-950/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-white pb-[env(safe-area-inset-bottom)] shadow-xl">
              <div className="flex items-center justify-end border-b border-stone-100 px-4 py-2">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <SidebarContent
                pathname={pathname}
                portalPrefix={portalPrefix}
                visibleNavItems={visibleNavItems}
                roleLabel={roleDef.label}
                userName={currentUser?.name ?? "Staff"}
                userEmail={currentUser?.email ?? ""}
                badgeTone={roleDef.badgeTone}
                onNavigate={() => setMobileMenuOpen(false)}
                onLogout={handleLogout}
              />
            </aside>
          </div>
        ) : null}

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-xs print:hidden">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open navigation menu"
                  aria-expanded={mobileMenuOpen}
                  className="inline-flex items-center justify-center rounded-lg border border-stone-200 p-2 text-stone-700 hover:bg-stone-100 lg:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
                  <span className="truncate text-xs font-medium uppercase tracking-wider text-stone-500">
                    {isManagerPortal
                      ? "Albarakah Manager Workspace"
                      : "Albarakah Admin Workspace"}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/30 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-900 transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
                >
                  <Store className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">View Storefront</span>
                </Link>

                {can("staff:manage") ? (
                  <button
                    type="button"
                    onClick={resetAllDemoData}
                    title="Reset store data to initial seed state"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-emerald-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Reset Data</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            </div>

            {role === "ANALYST_READ_ONLY" && currentUser ? (
              <div className="border-t border-stone-200 bg-stone-100 px-4 py-1.5 text-center text-xs text-stone-700">
                Read-only mode active ({roleDef.label}): viewing dashboards,
                reports, and records without edit permissions.
              </div>
            ) : role === "ORDER_STAFF" && currentUser ? (
              <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-900">
                Scoped Staff View ({currentUser.name}): showing assigned orders
                and masked customer contact details.
              </div>
            ) : null}
          </header>

          <main
            id="main-content"
            className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6"
          >
            {managerPortalBlocked ? (
              <AccessDenied
                roleLabel={roleDef.label}
                sectionName="Manager Portal"
              />
            ) : (
              children
            )}
          </main>
        </div>
      </div>

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        role="status"
        className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 pb-[env(safe-area-inset-bottom)] sm:px-0 print:hidden"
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
              onClick={() => dismissToast(toast.id)}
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

function SidebarContent({
  pathname,
  portalPrefix,
  visibleNavItems,
  roleLabel,
  userName,
  userEmail,
  badgeTone,
  onNavigate,
  onLogout,
}: {
  pathname: string;
  portalPrefix: "/admin" | "/manager";
  visibleNavItems: typeof ADMIN_NAV_ITEMS;
  roleLabel: string;
  userName: string;
  userEmail: string;
  badgeTone: "emerald" | "indigo" | "amber" | "slate";
  onNavigate?: () => void;
  onLogout: () => Promise<void>;
}) {
  return (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-800 text-sm font-bold tracking-wider text-white">
            AB
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-stone-900">
              Albarakah Textile
            </div>
            <div className="text-[11px] text-stone-500">
              {portalPrefix === "/manager"
                ? "Manager Portal"
                : "Store Administration"}
            </div>
          </div>
        </div>

        <nav aria-label="Store management sections" className="mt-6 space-y-1">
          {visibleNavItems.map((item) => {
            const fullHref = `${portalPrefix}${item.href}`;
            const active =
              item.href === ""
                ? pathname === portalPrefix
                : pathname.startsWith(fullHref);

            return (
              <Link
                key={fullHref}
                href={fullHref}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                  active
                    ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200"
                    : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                }`}
              >
                <span className={active ? "text-emerald-700" : "text-stone-400"}>
                  {NAV_ICONS[item.href]}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 rounded-xl border border-stone-200 bg-stone-50 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold text-stone-900">
            {userName}
          </span>
          <Badge tone={badgeTone}>{roleLabel.split(" / ")[0]}</Badge>
        </div>
        <p className="mt-0.5 truncate text-[11px] text-stone-500">
          {userEmail}
        </p>
        <div className="mt-2 flex items-center justify-between border-t border-stone-200 pt-2">
          <span className="text-[11px] text-stone-500">Authenticated</span>
          <button
            type="button"
            onClick={onLogout}
            className="text-[11px] font-medium text-emerald-800 hover:underline"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

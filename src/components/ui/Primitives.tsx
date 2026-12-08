"use client";

import React, { useEffect } from "react";
import { ShieldAlert, X } from "lucide-react";

export type BadgeTone =
  | "emerald"
  | "amber"
  | "rose"
  | "indigo"
  | "sky"
  | "slate";

const BADGE_STYLES: Record<BadgeTone, string> = {
  emerald: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  rose: "bg-rose-50 text-rose-800 ring-rose-200",
  indigo: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  sky: "bg-sky-50 text-sky-800 ring-sky-200",
  slate: "bg-stone-100 text-stone-700 ring-stone-200",
};

export function Badge({
  children,
  tone = "slate",
  className = "",
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE_STYLES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-stone-200 bg-white shadow-xs ${className}`}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-stone-900 sm:text-2xl">
          {title}
        </h1>
        <p className="mt-0.5 text-sm text-stone-600">{description}</p>
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
  tone?: "default" | "warning" | "success";
}) {
  const ring =
    tone === "warning"
      ? "border-amber-200 bg-amber-50/40"
      : tone === "success"
        ? "border-emerald-200 bg-emerald-50/30"
        : "border-stone-200 bg-white";

  return (
    <div className={`rounded-xl border p-4 shadow-xs ${ring}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-stone-500">
          {label}
        </span>
        {icon ? <span className="text-stone-400">{icon}</span> : null}
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-stone-900">
        {value}
      </div>
      {subtext ? (
        <p className="mt-1 text-xs text-stone-600">{subtext}</p>
      ) : null}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = "max-w-2xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center bg-stone-950/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className={`flex h-dvh w-full flex-col overflow-hidden bg-white sm:h-auto sm:max-h-[90vh] sm:rounded-2xl sm:border sm:border-stone-200 sm:shadow-xl ${maxWidthClass}`}
      >
        <div className="flex items-start justify-between border-b border-stone-200 px-5 py-4">
          <div>
            <h2
              id="modal-title"
              className="text-lg font-semibold text-stone-900"
            >
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-stone-500">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  );
}

export function AccessDenied({
  roleLabel,
  sectionName,
}: {
  roleLabel: string;
  sectionName: string;
}) {
  return (
    <Card className="mx-auto max-w-xl p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-800">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-stone-900">
        Access Restricted for {roleLabel}
      </h2>
      <p className="mt-2 text-sm text-stone-600">
        Your current role does not have permission to view or manage{" "}
        <span className="font-medium text-stone-800">{sectionName}</span>. Use
        the role switcher in the top bar to preview permissions for another
        admin role.
      </p>
    </Card>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ShieldCheck, Store } from "lucide-react";
import { DEMO_STAFF_ACCOUNTS, useAdminAuth } from "@/context/AdminAuthContext";
import { ROLE_DEFINITIONS } from "@/lib/permissions";

export function AdminLoginScreen() {
  const router = useRouter();
  const { login } = useAdminAuth();
  const [email, setEmail] = useState("hamza@albarakahtextile.com");
  const [password, setPassword] = useState("Albarakah@2026");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError("");
    setSubmitting(true);
    try {
      await login(demoEmail, demoPassword);
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-800 text-base font-bold tracking-wider text-white shadow-xs">
            AB
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-stone-900">
            Albarakah Admin Portal
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Sign in with your staff account to access store operations.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-2 border-b border-stone-100 pb-3 text-xs font-semibold uppercase tracking-wider text-stone-500">
            <Lock className="h-3.5 w-3.5 text-emerald-700" />
            Server-Authenticated Session
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-900"
            >
              {error}
            </div>
          ) : null}

          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-medium text-stone-700"
            >
              Staff Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-hidden"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-stone-700"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-hidden"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {/* Quick Demo Accounts */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            Seeded Staff Accounts (Password: Albarakah@2026)
          </div>
          <div className="mt-3 grid gap-2">
            {DEMO_STAFF_ACCOUNTS.map((acct) => (
              <button
                key={acct.role}
                type="button"
                disabled={submitting}
                onClick={() => handleQuickLogin(acct.email, acct.password)}
                className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-left text-xs transition hover:border-emerald-700 hover:bg-emerald-50/40"
              >
                <div>
                  <div className="font-semibold text-stone-900">
                    {acct.name}
                  </div>
                  <div className="font-mono text-[11px] text-stone-500">
                    {acct.email}
                  </div>
                </div>
                <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-800 ring-1 ring-stone-200">
                  {ROLE_DEFINITIONS[acct.role].shortLabel}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="text-center">
          <Link
            href="/store"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 hover:underline"
          >
            <Store className="h-3.5 w-3.5" />
            Go to Customer Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}

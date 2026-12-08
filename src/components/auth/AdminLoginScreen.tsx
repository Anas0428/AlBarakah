"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Store } from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";

export function AdminLoginScreen({
  portal = "admin",
}: {
  portal?: "admin" | "manager";
}) {
  const router = useRouter();
  const { login, logout } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isManagerPortal = portal === "manager";
  const heading = isManagerPortal
    ? "Albarakah Manager Portal"
    : "Albarakah Admin Portal";
  const subtitle = isManagerPortal
    ? "Sign in with your Store Manager credentials to manage store operations."
    : "Sign in with your authorized staff credentials to continue.";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(email, password);
      if (
        isManagerPortal &&
        user.role !== "STORE_MANAGER" &&
        user.role !== "OWNER_SUPER_ADMIN"
      ) {
        await logout();
        setError(
          "Manager Portal access requires Store Manager or Owner credentials."
        );
        setSubmitting(false);
        return;
      }
      router.replace(isManagerPortal ? "/manager" : "/admin");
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
            {heading}
          </h1>
          <p className="mt-1 text-sm text-stone-600">{subtitle}</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-2 border-b border-stone-100 pb-3 text-xs font-semibold uppercase tracking-wider text-stone-500">
            <Lock className="h-3.5 w-3.5 text-emerald-700" />
            Protected Portal Sign In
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
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@albarakahtextile.com"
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
              placeholder="Enter your password"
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

        <div className="flex items-center justify-center gap-4 text-xs">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-medium text-emerald-800 hover:underline"
          >
            <Store className="h-3.5 w-3.5" />
            Customer Storefront
          </Link>
          <span className="text-stone-300">|</span>
          <Link
            href={isManagerPortal ? "/admin/login" : "/manager/login"}
            className="font-medium text-stone-600 hover:text-stone-900 hover:underline"
          >
            {isManagerPortal ? "Admin Sign In" : "Manager Sign In"}
          </Link>
        </div>
      </div>
    </div>
  );
}

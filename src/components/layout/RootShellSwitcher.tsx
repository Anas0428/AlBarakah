"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { AdminAuthProvider } from "@/context/AdminAuthContext";
import { CartProvider } from "@/context/CartContext";
import { AdminShell } from "@/components/layout/AdminShell";
import { StoreShell } from "@/components/store/StoreShell";

export function RootShellSwitcher({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname.startsWith("/store")) {
    return (
      <CartProvider>
        <StoreShell>{children}</StoreShell>
      </CartProvider>
    );
  }

  if (pathname === "/login") {
    return <AdminAuthProvider>{children}</AdminAuthProvider>;
  }

  return (
    <AdminAuthProvider>
      <AdminShell>{children}</AdminShell>
    </AdminAuthProvider>
  );
}

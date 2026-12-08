"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { AdminLoginScreen } from "@/components/auth/AdminLoginScreen";

export default function AdminLoginPage() {
  const router = useRouter();
  const { currentUser, authLoading } = useAdminAuth();

  useEffect(() => {
    if (!authLoading && currentUser) {
      router.replace("/admin");
    }
  }, [authLoading, currentUser, router]);

  return <AdminLoginScreen portal="admin" />;
}

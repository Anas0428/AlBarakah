"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { AdminLoginScreen } from "@/components/auth/AdminLoginScreen";

export default function ManagerLoginPage() {
  const router = useRouter();
  const { currentUser, authLoading } = useAdminAuth();

  useEffect(() => {
    if (!authLoading && currentUser) {
      router.replace("/manager");
    }
  }, [authLoading, currentUser, router]);

  return <AdminLoginScreen portal="manager" />;
}

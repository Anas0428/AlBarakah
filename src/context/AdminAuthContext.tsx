"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { hasAnyPermission, hasPermission, ROLE_DEFINITIONS } from "@/lib/permissions";
import { analyticsService } from "@/services/analyticsService";
import { apiJson } from "@/services/apiClient";
import { AdminRole, AdminUser, Permission } from "@/types/domain";

export const DEMO_STAFF_ACCOUNTS: Array<{
  role: AdminRole;
  name: string;
  email: string;
  password: string;
}> = [
  {
    role: "OWNER_SUPER_ADMIN",
    name: "Hamza Albarakah",
    email: "hamza@albarakahtextile.com",
    password: "Albarakah@2026",
  },
  {
    role: "STORE_MANAGER",
    name: "Sana Malik",
    email: "sana.manager@albarakahtextile.com",
    password: "Albarakah@2026",
  },
  {
    role: "ORDER_STAFF",
    name: "Kamran Iqbal",
    email: "kamran.orders@albarakahtextile.com",
    password: "Albarakah@2026",
  },
  {
    role: "ANALYST_READ_ONLY",
    name: "Nadia Javed",
    email: "nadia.analytics@albarakahtextile.com",
    password: "Albarakah@2026",
  },
];

export interface ToastMessage {
  id: string;
  tone: "success" | "error" | "info";
  text: string;
}

interface AdminAuthContextValue {
  currentUser: AdminUser | null;
  authLoading: boolean;
  role: AdminRole;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  switchRole: (role: AdminRole) => Promise<void>;
  can: (permission: Permission) => boolean;
  canAny: (permissions: Permission[]) => boolean;
  dataVersion: number;
  bumpDataVersion: () => void;
  resetAllDemoData: () => Promise<void>;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage["tone"]) => void;
  dismissToast: (id: string) => void;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataVersion, setDataVersion] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, tone: ToastMessage["tone"] = "success") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  useEffect(() => {
    let active = true;
    apiJson<{ user: AdminUser | null }>("/api/auth/session")
      .then((res) => {
        if (!active) return;
        setCurrentUser(res.user);
        setAuthLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setCurrentUser(null);
        setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiJson<{ user: AdminUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setCurrentUser(res.user);
      setDataVersion((v) => v + 1);
      notify(
        `Signed in as ${res.user.name} (${ROLE_DEFINITIONS[res.user.role].label})`,
        "info"
      );
    },
    [notify]
  );

  const logout = useCallback(async () => {
    await apiJson<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
    setCurrentUser(null);
    notify("Signed out of admin portal.", "info");
  }, [notify]);

  const switchRole = useCallback(
    async (nextRole: AdminRole) => {
      const demoAccount = DEMO_STAFF_ACCOUNTS.find((a) => a.role === nextRole);
      if (!demoAccount) return;
      try {
        await login(demoAccount.email, demoAccount.password);
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Unable to switch role.",
          "error"
        );
      }
    },
    [login, notify]
  );

  const role: AdminRole = currentUser?.role ?? "ANALYST_READ_ONLY";

  const can = useCallback(
    (permission: Permission) =>
      currentUser ? hasPermission(currentUser.role, permission) : false,
    [currentUser]
  );

  const canAny = useCallback(
    (permissions: Permission[]) =>
      currentUser ? hasAnyPermission(currentUser.role, permissions) : false,
    [currentUser]
  );

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const resetAllDemoData = useCallback(async () => {
    try {
      await analyticsService.resetDemoData();
      setDataVersion((v) => v + 1);
      notify("SQLite database reset to initial demo state.", "info");
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to reset database.",
        "error"
      );
    }
  }, [notify]);

  return (
    <AdminAuthContext.Provider
      value={{
        currentUser,
        authLoading,
        role,
        login,
        logout,
        switchRole,
        can,
        canAny,
        dataVersion,
        bumpDataVersion,
        resetAllDemoData,
        toasts,
        notify,
        dismissToast,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  }
  return ctx;
}

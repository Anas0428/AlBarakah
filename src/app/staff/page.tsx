"use client";

import React, { useEffect, useState } from "react";
import { Check, Minus, ShieldCheck } from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { formatDateTime } from "@/lib/format";
import {
  ALL_ROLES,
  hasPermission,
  ROLE_DEFINITIONS,
} from "@/lib/permissions";
import { analyticsService } from "@/services/analyticsService";
import { AdminAccountStatus, AdminRole, AdminUser, Permission } from "@/types/domain";
import {
  AccessDenied,
  Badge,
  Card,
  PageHeader,
} from "@/components/ui/Primitives";

const PERMISSION_ROWS: Array<{ label: string; permission: Permission }> = [
  { label: "View Dashboard & Metrics", permission: "dashboard:view" },
  { label: "View Catalog & Categories", permission: "catalog:view" },
  { label: "Create & Edit Products", permission: "catalog:write" },
  { label: "Publish & Archive Products", permission: "catalog:publish_archive" },
  { label: "View Variant Inventory", permission: "inventory:view" },
  { label: "Record Stock Movements", permission: "inventory:adjust" },
  { label: "Configure Low-Stock Thresholds", permission: "inventory:thresholds" },
  { label: "View All Orders", permission: "orders:view_all" },
  { label: "View Assigned Orders Only", permission: "orders:view_assigned" },
  { label: "Update Order Status & Tracking", permission: "orders:update_status" },
  { label: "Export Orders CSV", permission: "orders:export" },
  { label: "View Full Customer PII", permission: "customers:view_full" },
  { label: "View Masked Customer Info", permission: "customers:view_limited" },
  { label: "Edit Customer Notes", permission: "customers:write_notes" },
  { label: "View Promotions & Content", permission: "promotions:view" },
  { label: "Edit Promotions & Policies", permission: "promotions:write" },
  { label: "Export Sales & Inventory Reports", permission: "reports:export" },
  { label: "Manage Staff Accounts & Settings", permission: "staff:manage" },
];

export default function StaffAccessPage() {
  const { can, role, dataVersion, bumpDataVersion, notify } = useAdminAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);

  useEffect(() => {
    if (!can("staff:manage")) return;
    let active = true;
    analyticsService.listAdminUsers().then((list) => {
      if (!active) return;
      setUsers(list);
    });
    return () => {
      active = false;
    };
  }, [can, dataVersion]);

  if (!can("staff:manage")) {
    return (
      <AccessDenied
        roleLabel={ROLE_DEFINITIONS[role].label}
        sectionName="Staff & Access Control"
      />
    );
  }

  const handleUpdateUser = async (
    user: AdminUser,
    updates: { role?: AdminRole; status?: AdminAccountStatus }
  ) => {
    try {
      await analyticsService.updateAdminRoleOrStatus(user.id, updates);
      bumpDataVersion();
      notify(`Updated access settings for ${user.name}.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to update staff account.",
        "error"
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & Role-Based Access"
        description="Owner-only overview of admin user accounts, account status, and the four-role permission matrix."
      />

      {/* Staff Accounts */}
      <Card className="overflow-hidden">
        <div className="border-b border-stone-200 px-5 py-3.5">
          <h2 className="text-base font-semibold text-stone-900">
            Admin User Accounts
          </h2>
          <p className="text-xs text-stone-500">
            Mock admin accounts aligned with Section 5 of the Albarakah Textile project plan.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-sm">
            <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3">Staff Member</th>
                <th className="px-4 py-3">Assigned Role</th>
                <th className="px-4 py-3">Account Status</th>
                <th className="px-4 py-3">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {users.map((user) => (
                <tr key={user.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-stone-900">
                      {user.name}
                    </div>
                    <div className="text-xs text-stone-500">{user.email}</div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Role for ${user.name}`}
                      value={user.role}
                      onChange={(e) =>
                        handleUpdateUser(user, {
                          role: e.target.value as AdminRole,
                        })
                      }
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                    >
                      {ALL_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_DEFINITIONS[r].label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateUser(user, {
                          status:
                            user.status === "active" ? "suspended" : "active",
                        })
                      }
                      className="inline-flex items-center gap-1.5"
                    >
                      <Badge
                        tone={user.status === "active" ? "emerald" : "rose"}
                      >
                        {user.status === "active" ? "Active" : "Suspended"}
                      </Badge>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-600">
                    {formatDateTime(user.lastActiveAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Permission Matrix */}
      <Card className="overflow-hidden">
        <div className="flex items-center gap-2 border-b border-stone-200 px-5 py-3.5">
          <ShieldCheck className="h-4 w-4 text-emerald-700" />
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              Role Permission Matrix
            </h2>
            <p className="text-xs text-stone-500">
              Switch your active role in the top header to test every capability below.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-xs">
            <thead className="bg-stone-50 text-left font-semibold uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3">Capability</th>
                {ALL_ROLES.map((r) => (
                  <th key={r} className="px-4 py-3 text-center">
                    {ROLE_DEFINITIONS[r].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {PERMISSION_ROWS.map((row) => (
                <tr key={row.permission} className="hover:bg-stone-50/70">
                  <td className="px-4 py-2.5 font-medium text-stone-800">
                    {row.label}
                  </td>
                  {ALL_ROLES.map((r) => {
                    const allowed = hasPermission(r, row.permission);
                    return (
                      <td key={r} className="px-4 py-2.5 text-center">
                        {allowed ? (
                          <span
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"
                            aria-label="Allowed"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        ) : (
                          <span
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-stone-100 text-stone-400"
                            aria-label="Not permitted"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

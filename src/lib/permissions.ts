import { AdminRole, Permission } from "@/types/domain";

export interface RoleDefinition {
  role: AdminRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeTone: "emerald" | "indigo" | "amber" | "slate";
  permissions: Permission[];
}

/**
 * Centralized Role-Based Access Control matrix. Only two roles exist:
 * Super Admin (full access, including order approval) and Manager
 * (products, stock, and order viewing — but no order approval).
 */
export const ROLE_DEFINITIONS: Record<AdminRole, RoleDefinition> = {
  SUPER_ADMIN: {
    role: "SUPER_ADMIN",
    label: "Super Admin",
    shortLabel: "Super Admin",
    description:
      "Full access to all settings, staff accounts, products, inventory, orders, approvals, reports, and exports.",
    badgeTone: "emerald",
    permissions: [
      "dashboard:view",
      "catalog:view",
      "catalog:write",
      "catalog:publish_archive",
      "inventory:view",
      "inventory:adjust",
      "inventory:thresholds",
      "orders:view_all",
      "orders:update_status",
      "orders:approve",
      "orders:export",
      "customers:view_full",
      "customers:write_notes",
      "promotions:view",
      "promotions:write",
      "reports:export",
      "staff:manage",
      "settings:manage",
    ],
  },
  MANAGER: {
    role: "MANAGER",
    label: "Manager",
    shortLabel: "Manager",
    description:
      "Adds products, manages stock, and views orders. Cannot approve orders — approval is Super Admin only.",
    badgeTone: "indigo",
    permissions: [
      "dashboard:view",
      "catalog:view",
      "catalog:write",
      "catalog:publish_archive",
      "inventory:view",
      "inventory:adjust",
      "inventory:thresholds",
      "orders:view_all",
      "orders:update_status",
      "orders:export",
      "customers:view_full",
      "customers:write_notes",
      "promotions:view",
      "reports:export",
    ],
  },
};

export const ALL_ROLES: AdminRole[] = ["SUPER_ADMIN", "MANAGER"];

/** Check whether a given role grants the requested permission. */
export function hasPermission(role: AdminRole, permission: Permission): boolean {
  return ROLE_DEFINITIONS[role]?.permissions.includes(permission) ?? false;
}

/** Check whether a role holds at least one of the listed permissions. */
export function hasAnyPermission(
  role: AdminRole,
  permissions: Permission[]
): boolean {
  return permissions.some((p) => hasPermission(role, p));
}

export interface NavItemConfig {
  href: string;
  label: string;
  description: string;
  requiredAnyPermissions: Permission[];
}

export function getPortalPrefix(pathname: string): "/admin" | "/manager" {
  return pathname.startsWith("/manager") ? "/manager" : "/admin";
}

export const ADMIN_NAV_ITEMS: NavItemConfig[] = [
  {
    href: "",
    label: "Dashboard",
    description: "Sales, order statuses, and stock health",
    requiredAnyPermissions: ["dashboard:view"],
  },
  {
    href: "/catalog",
    label: "Catalog",
    description: "Products, categories, seasons, and media",
    requiredAnyPermissions: ["catalog:view"],
  },
  {
    href: "/inventory",
    label: "Inventory",
    description: "Fabric meter stock levels and movement log",
    requiredAnyPermissions: ["inventory:view"],
  },
  {
    href: "/orders",
    label: "Orders",
    description: "WhatsApp & store order fulfillment",
    requiredAnyPermissions: ["orders:view_all"],
  },
  {
    href: "/customers",
    label: "Customers",
    description: "Customer directory and repeat insights",
    requiredAnyPermissions: ["customers:view_full"],
  },
  {
    href: "/promotions",
    label: "Promotions & Content",
    description: "Discount codes, banners, and policies",
    requiredAnyPermissions: ["promotions:view"],
  },
  {
    href: "/staff",
    label: "Staff & Access",
    description: "Admin roles and permission controls",
    requiredAnyPermissions: ["staff:manage"],
  },
];

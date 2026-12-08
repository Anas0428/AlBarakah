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
 * Centralized Role-Based Access Control matrix aligned with Section 5
 * (Admin Roles and Security) of the Albarakah Textile Project Plan.
 */
export const ROLE_DEFINITIONS: Record<AdminRole, RoleDefinition> = {
  OWNER_SUPER_ADMIN: {
    role: "OWNER_SUPER_ADMIN",
    label: "Owner / Super Admin",
    shortLabel: "Owner",
    description:
      "Full access to all settings, staff accounts, products, inventory, orders, reports, and exports.",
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
  STORE_MANAGER: {
    role: "STORE_MANAGER",
    label: "Store Manager",
    shortLabel: "Manager",
    description:
      "Manages products, inventory, orders, customer service, promotions, and operational reports.",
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
      "promotions:write",
      "reports:export",
    ],
  },
  ORDER_STAFF: {
    role: "ORDER_STAFF",
    label: "Order Staff",
    shortLabel: "Order Staff",
    description:
      "Views and updates assigned orders with limited customer details; read-only stock visibility.",
    badgeTone: "amber",
    permissions: [
      "dashboard:view",
      "inventory:view",
      "orders:view_assigned",
      "orders:update_status",
      "customers:view_limited",
    ],
  },
  ANALYST_READ_ONLY: {
    role: "ANALYST_READ_ONLY",
    label: "Analyst / Read-only",
    shortLabel: "Analyst",
    description:
      "Views dashboards, reports, catalog, inventory, and orders without modifying store data.",
    badgeTone: "slate",
    permissions: [
      "dashboard:view",
      "catalog:view",
      "inventory:view",
      "orders:view_all",
      "customers:view_limited",
      "promotions:view",
      "reports:export",
    ],
  },
};

export const ALL_ROLES: AdminRole[] = [
  "OWNER_SUPER_ADMIN",
  "STORE_MANAGER",
  "ORDER_STAFF",
  "ANALYST_READ_ONLY",
];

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
    description: "Products, variants, categories, and media",
    requiredAnyPermissions: ["catalog:view"],
  },
  {
    href: "/inventory",
    label: "Inventory",
    description: "Variant stock levels and movement log",
    requiredAnyPermissions: ["inventory:view"],
  },
  {
    href: "/orders",
    label: "Orders",
    description: "WhatsApp & store order fulfillment",
    requiredAnyPermissions: ["orders:view_all", "orders:view_assigned"],
  },
  {
    href: "/customers",
    label: "Customers",
    description: "Customer directory and repeat insights",
    requiredAnyPermissions: ["customers:view_full", "customers:view_limited"],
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

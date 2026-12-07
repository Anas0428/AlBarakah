import {
  AdminAccountStatus,
  AdminRole,
  AdminUser,
  DashboardMetrics,
  DateRangeFilter,
} from "@/types/domain";
import { apiJson } from "./apiClient";

export const analyticsService = {
  async getDashboardMetrics(
    filter: DateRangeFilter
  ): Promise<DashboardMetrics> {
    const params = new URLSearchParams({ preset: filter.preset });
    if (filter.startDate) params.set("startDate", filter.startDate);
    if (filter.endDate) params.set("endDate", filter.endDate);
    return apiJson<DashboardMetrics>(`/api/admin/dashboard?${params.toString()}`);
  },

  async listAdminUsers(): Promise<AdminUser[]> {
    const data = await apiJson<{ users: AdminUser[] }>("/api/admin/staff");
    return data.users;
  },

  async updateAdminRoleOrStatus(
    userId: string,
    updates: { role?: AdminRole; status?: AdminAccountStatus }
  ): Promise<AdminUser> {
    const data = await apiJson<{ user: AdminUser }>(
      `/api/admin/staff/${encodeURIComponent(userId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(updates),
      }
    );
    return data.user;
  },

  async resetDemoData(): Promise<void> {
    await apiJson<{ ok: boolean }>("/api/admin/reset", {
      method: "POST",
    });
  },
};

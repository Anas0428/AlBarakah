import { AdminRole, Customer, Order } from "@/types/domain";
import { apiJson } from "./apiClient";

export interface CustomerSummaryView extends Customer {
  orderCount: number;
  qualifyingOrderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  isRepeatCustomer: boolean;
  isMasked: boolean;
}

export interface CustomerDetailView extends CustomerSummaryView {
  orders: Order[];
}

export const customerService = {
  async listCustomers(_role: AdminRole): Promise<CustomerSummaryView[]> {
    void _role;
    const data = await apiJson<{ customers: CustomerSummaryView[] }>(
      "/api/admin/customers"
    );
    return data.customers;
  },

  async getCustomerDetail(
    customerId: string,
    _role: AdminRole
  ): Promise<CustomerDetailView> {
    void _role;
    const data = await apiJson<{ customer: CustomerDetailView }>(
      `/api/admin/customers/${encodeURIComponent(customerId)}`
    );
    return data.customer;
  },

  async updateCustomerNotes(
    customerId: string,
    notes: string
  ): Promise<Customer> {
    const data = await apiJson<{ customer: Customer }>(
      `/api/admin/customers/${encodeURIComponent(customerId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ notes }),
      }
    );
    return data.customer;
  },
};

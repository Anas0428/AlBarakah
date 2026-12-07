import {
  AdminRole,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/domain";
import { apiJson } from "./apiClient";

export const ORDER_WORKFLOW_STEPS: OrderStatus[] = [
  "New",
  "Pending Confirmation",
  "Confirmed",
  "Processing",
  "Dispatched",
  "Delivered",
];

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  New: ["Pending Confirmation", "Confirmed", "Cancelled"],
  "Pending Confirmation": ["Confirmed", "Cancelled"],
  Confirmed: ["Processing", "Cancelled"],
  Processing: ["Dispatched", "Cancelled"],
  Dispatched: ["Delivered", "Returned"],
  Delivered: ["Returned"],
  Cancelled: [],
  Returned: [],
};

export interface OrderCustomerView {
  id: string;
  name: string;
  phone: string;
  deliveryAddress: string;
  city: string;
  isMasked: boolean;
}

export interface OrderSummaryView extends Order {
  customer: OrderCustomerView;
  itemCount: number;
  assignedStaffName: string;
}

export interface OrderDetailView extends OrderSummaryView {
  items: OrderItem[];
}

export interface OrderActorContext {
  actorId: string;
  actorName: string;
  role: AdminRole;
}

export interface UpdateOrderStatusInput {
  orderId: string;
  nextStatus: OrderStatus;
  note?: string;
  cancellationOrReturnReason?: string;
  actor: OrderActorContext;
}

export interface UpdateOrderDetailsInput {
  orderId: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  deliveryFee: number;
  trackingReference?: string;
  assignedStaffId?: string;
  internalNotes: string;
}

export const orderService = {
  async listOrders(_actor: OrderActorContext): Promise<OrderSummaryView[]> {
    void _actor;
    const data = await apiJson<{ orders: OrderSummaryView[] }>(
      "/api/admin/orders"
    );
    return data.orders;
  },

  async getOrderDetail(
    orderId: string,
    _actor: OrderActorContext
  ): Promise<OrderDetailView> {
    void _actor;
    const data = await apiJson<{ order: OrderDetailView }>(
      `/api/admin/orders/${encodeURIComponent(orderId)}`
    );
    return data.order;
  },

  async updateOrderStatus(
    input: UpdateOrderStatusInput
  ): Promise<OrderDetailView> {
    const data = await apiJson<{ order: OrderDetailView }>(
      `/api/admin/orders/${encodeURIComponent(input.orderId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({
          nextStatus: input.nextStatus,
          note: input.note,
          cancellationOrReturnReason: input.cancellationOrReturnReason,
        }),
      }
    );
    return data.order;
  },

  async updateOrderDetails(
    input: UpdateOrderDetailsInput,
    _actor: OrderActorContext
  ): Promise<OrderDetailView> {
    void _actor;
    const data = await apiJson<{ order: OrderDetailView }>(
      `/api/admin/orders/${encodeURIComponent(input.orderId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          paymentMethod: input.paymentMethod,
          paymentStatus: input.paymentStatus,
          deliveryFee: input.deliveryFee,
          trackingReference: input.trackingReference,
          assignedStaffId: input.assignedStaffId,
          internalNotes: input.internalNotes,
        }),
      }
    );
    return data.order;
  },
};

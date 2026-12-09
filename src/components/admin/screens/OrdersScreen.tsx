"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Download,
  Eye,
  Lock,
  Printer,
  Search,
  Truck,
} from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import {
  exportToCsv,
  formatCurrency,
  formatDate,
  formatDateTime,
} from "@/lib/format";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import { analyticsService } from "@/services/analyticsService";
import {
  ALLOWED_ORDER_TRANSITIONS,
  ORDER_WORKFLOW_STEPS,
  OrderDetailView,
  orderService,
  OrderSummaryView,
} from "@/services/orderService";
import {
  AdminUser,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/domain";
import {
  AccessDenied,
  Badge,
  Card,
  Modal,
  PageHeader,
} from "@/components/ui/Primitives";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/ui/StatusBadge";

const ALL_ORDER_STATUSES: OrderStatus[] = [
  "New",
  "Pending Confirmation",
  "Confirmed",
  "Processing",
  "Dispatched",
  "Delivered",
  "Cancelled",
  "Returned",
];

export default function OrdersPage() {
  const { currentUser, can, role, dataVersion, bumpDataVersion, notify } =
    useAdminAuth();

  const [orders, setOrders] = useState<OrderSummaryView[]>([]);
  const [staffUsers, setStaffUsers] = useState<AdminUser[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | OrderStatus>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Order Detail Modal state
  const [selectedOrder, setSelectedOrder] = useState<OrderDetailView | null>(
    null
  );
  const [detailOpen, setDetailOpen] = useState(false);
  const [transitionNote, setTransitionNote] = useState("");
  const [cancelReturnReason, setCancelReturnReason] = useState("");
  const [pendingTerminalStatus, setPendingTerminalStatus] = useState<
    "Cancelled" | "Returned" | null
  >(null);

  // Payment/delivery editable fields
  const [payMethod, setPayMethod] = useState<PaymentMethod>("Cash on Delivery");
  const [payStatus, setPayStatus] = useState<PaymentStatus>("Unpaid");
  const [deliveryFee, setDeliveryFee] = useState("250");
  const [trackingRef, setTrackingRef] = useState("");
  const [assignedStaffId, setAssignedStaffId] = useState("");
  const [internalNotes, setInternalNotes] = useState("");

  const hasAccess = can("orders:view_all");

  useEffect(() => {
    if (!hasAccess || !currentUser) return;
    let active = true;
    Promise.all([
      orderService.listOrders({
        actorId: currentUser.id,
        actorName: currentUser.name,
        role,
      }),
      analyticsService.listAdminUsers(),
    ]).then(([list, users]) => {
      if (!active) return;
      setOrders(list);
      setStaffUsers(users);
    });
    return () => {
      active = false;
    };
  }, [hasAccess, currentUser, role, dataVersion]);

  if (!hasAccess) {
    return (
      <AccessDenied
        roleLabel={ROLE_DEFINITIONS[role].label}
        sectionName="Order Management"
      />
    );
  }

  const canUpdateOrders = can("orders:update_status");
  const canApproveOrders = can("orders:approve");
  const canExportOrders = can("orders:export");

  const filteredOrders = orders.filter((o) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.customer.name.toLowerCase().includes(q) ||
      o.customer.city.toLowerCase().includes(q);
    const matchesStatus = statusFilter === "all" || o.status === statusFilter;
    const orderDay = o.createdAt.slice(0, 10);
    const matchesFrom = !dateFrom || orderDay >= dateFrom;
    const matchesTo = !dateTo || orderDay <= dateTo;
    return matchesSearch && matchesStatus && matchesFrom && matchesTo;
  });

  const openOrderDetail = async (orderId: string) => {
    if (!currentUser) return;
    try {
      const detail = await orderService.getOrderDetail(orderId, {
        actorId: currentUser.id,
        actorName: currentUser.name,
        role,
      });
      setSelectedOrder(detail);
      setPayMethod(detail.paymentMethod);
      setPayStatus(detail.paymentStatus);
      setDeliveryFee(String(detail.deliveryFee));
      setTrackingRef(detail.trackingReference ?? "");
      setAssignedStaffId(detail.assignedStaffId ?? "");
      setInternalNotes(detail.internalNotes);
      setTransitionNote("");
      setCancelReturnReason("");
      setPendingTerminalStatus(null);
      setDetailOpen(true);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Unable to load order details.",
        "error"
      );
    }
  };

  const handleTransitionStatus = async (nextStatus: OrderStatus) => {
    if (!selectedOrder || !currentUser) return;
    if (
      (nextStatus === "Cancelled" || nextStatus === "Returned") &&
      pendingTerminalStatus !== nextStatus
    ) {
      setPendingTerminalStatus(nextStatus);
      return;
    }

    try {
      const updated = await orderService.updateOrderStatus({
        orderId: selectedOrder.id,
        nextStatus,
        note: transitionNote,
        cancellationOrReturnReason: cancelReturnReason,
        actor: {
          actorId: currentUser.id,
          actorName: currentUser.name,
          role,
        },
      });
      setSelectedOrder(updated);
      setTransitionNote("");
      setCancelReturnReason("");
      setPendingTerminalStatus(null);
      bumpDataVersion();
      notify(`Order ${updated.orderNumber} moved to ${nextStatus}.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Status update failed.",
        "error"
      );
    }
  };

  const handleSavePaymentAndDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !currentUser) return;
    try {
      const updated = await orderService.updateOrderDetails(
        {
          orderId: selectedOrder.id,
          paymentMethod: payMethod,
          paymentStatus: payStatus,
          deliveryFee: Number(deliveryFee) || 0,
          trackingReference: trackingRef,
          assignedStaffId,
          internalNotes,
        },
        {
          actorId: currentUser.id,
          actorName: currentUser.name,
          role,
        }
      );
      setSelectedOrder(updated);
      bumpDataVersion();
      notify(`Updated payment, delivery, and notes for ${updated.orderNumber}.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to save order details.",
        "error"
      );
    }
  };

  const handleExportOrdersCsv = () => {
    exportToCsv(
      "albarakah-orders-export.csv",
      [
        "Order Number",
        "Date",
        "Customer",
        "City",
        "Status",
        "Payment Method",
        "Payment Status",
        "Subtotal",
        "Discount",
        "Delivery Fee",
        "Total",
        "Tracking",
      ],
      filteredOrders.map((o) => [
        o.orderNumber,
        formatDate(o.createdAt),
        o.customer.name,
        o.customer.city,
        o.status,
        o.paymentMethod,
        o.paymentStatus,
        o.subtotal,
        o.discountAmount,
        o.deliveryFee,
        o.totalAmount,
        o.trackingReference ?? "",
      ])
    );
    notify(`Exported ${filteredOrders.length} orders to CSV.`);
  };

  const handleExportSinglePackingCsv = () => {
    if (!selectedOrder) return;
    exportToCsv(
      `${selectedOrder.orderNumber}-packing-slip.csv`,
      ["Order #", "SKU", "Product", "Item", "Quantity", "Meters", "Unit Price", "Line Total"],
      selectedOrder.items.map((item) => [
        selectedOrder.orderNumber,
        item.sku,
        item.productName,
        item.itemLabel,
        item.quantity,
        item.meters,
        item.unitPrice,
        item.quantity * item.unitPrice,
      ])
    );
    notify(`Exported packing slip for ${selectedOrder.orderNumber}.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="Process WhatsApp & store orders through confirmation, packing, dispatch, delivery, and returns."
        actions={
          canExportOrders ? (
            <button
              type="button"
              onClick={handleExportOrdersCsv}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50 sm:min-h-0"
            >
              <Download className="h-4 w-4 text-emerald-700" />
              Export Filtered CSV
            </button>
          ) : null
        }
      />

      {/* Search & Filters */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="search"
              aria-label="Search orders by order number or customer"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search order #, customer, city..."
              className="w-full rounded-lg border border-stone-300 py-1.5 pl-9 pr-3 text-sm"
            />
          </div>

          <select
            aria-label="Filter orders by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | OrderStatus)
            }
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="all">All Statuses</option>
            {ALL_ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-1.5 text-xs text-stone-600">
            <span>From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-stone-300 px-2 py-1 text-xs text-stone-800"
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-stone-600">
            <span>To</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-lg border border-stone-300 px-2 py-1 text-xs text-stone-800"
            />
          </label>
        </div>
      </Card>

      {/* Orders Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-sm">
            <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {filteredOrders.map((order) => (
                <tr key={order.id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-semibold text-stone-900">
                      {order.orderNumber}
                    </div>
                    <div className="text-xs text-stone-500">
                      {formatDateTime(order.createdAt)} · {order.itemCount} item(s)
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-stone-900">
                      {order.customer.name}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-stone-500">
                      {order.customer.isMasked ? (
                        <Lock className="h-3 w-3 text-amber-600" />
                      ) : null}
                      <span>
                        {order.customer.city} · {order.customer.phone}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <OrderStatusBadge status={order.status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-xs text-stone-700">
                      {order.paymentMethod}
                    </div>
                    <div className="mt-0.5">
                      <PaymentStatusBadge status={order.paymentStatus} />
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-600">
                    {order.assignedStaffName}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-stone-900">
                    {formatCurrency(order.totalAmount)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openOrderDetail(order.id)}
                      className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 sm:min-h-0 sm:px-2.5"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredOrders.length === 0 ? (
          <p className="p-8 text-center text-sm text-stone-500">
            No orders match the current search or filters.
          </p>
        ) : null}
      </Card>

      {/* Order Detail Modal */}
      <Modal
        open={detailOpen && selectedOrder !== null}
        onClose={() => setDetailOpen(false)}
        title={selectedOrder ? `Order ${selectedOrder.orderNumber}` : "Order"}
        subtitle={
          selectedOrder
            ? `Created ${formatDateTime(selectedOrder.createdAt)} · Assigned to ${selectedOrder.assignedStaffName}`
            : undefined
        }
        maxWidthClass="max-w-4xl"
      >
        {selectedOrder ? (
          <div className="space-y-6">
            {/* Top Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3.5">
              <div className="flex items-center gap-2">
                <OrderStatusBadge status={selectedOrder.status} />
                <PaymentStatusBadge status={selectedOrder.paymentStatus} />
                {selectedOrder.promotionCode ? (
                  <Badge tone="emerald">
                    Promo: {selectedOrder.promotionCode}
                  </Badge>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 sm:min-h-0"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Slip
                </button>
                {canExportOrders ? (
                  <button
                    type="button"
                    onClick={handleExportSinglePackingCsv}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 sm:min-h-0"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Packing CSV
                  </button>
                ) : null}
              </div>
            </div>

            {/* Workflow Stepper */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Fulfillment Progression
              </h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                {ORDER_WORKFLOW_STEPS.map((step, index) => {
                  const currentIdx = ORDER_WORKFLOW_STEPS.indexOf(
                    selectedOrder.status
                  );
                  const reached = currentIdx >= index;
                  const isCurrent = selectedOrder.status === step;
                  return (
                    <div
                      key={step}
                      className={`rounded-lg border px-2.5 py-2 text-center text-[11px] font-medium ${
                        isCurrent
                          ? "border-emerald-700 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-700/20"
                          : reached
                            ? "border-emerald-200 bg-emerald-50/40 text-emerald-800"
                            : "border-stone-200 bg-white text-stone-400"
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1">
                        {reached ? <Check className="h-3 w-3" /> : null}
                        <span>{step}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {selectedOrder.cancellationOrReturnReason ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
                  <strong>{selectedOrder.status} reason:</strong>{" "}
                  {selectedOrder.cancellationOrReturnReason}
                </div>
              ) : null}

              {canUpdateOrders &&
              ALLOWED_ORDER_TRANSITIONS[selectedOrder.status].length > 0 ? (
                <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/80 p-3.5 print:hidden">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      aria-label="Status transition note"
                      value={transitionNote}
                      onChange={(e) => setTransitionNote(e.target.value)}
                      placeholder="Optional note for status change log..."
                      className="min-w-[200px] flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs"
                    />
                    {ALLOWED_ORDER_TRANSITIONS[selectedOrder.status]
                      .filter(
                        (nextStatus) =>
                          nextStatus !== "Confirmed" || canApproveOrders
                      )
                      .map((nextStatus) => {
                        const isTerminal =
                          nextStatus === "Cancelled" ||
                          nextStatus === "Returned";
                        return (
                          <button
                            key={nextStatus}
                            type="button"
                            onClick={() => handleTransitionStatus(nextStatus)}
                            className={`inline-flex min-h-11 items-center rounded-lg px-4 py-1.5 text-xs font-semibold transition sm:min-h-0 sm:px-3 ${
                              isTerminal
                                ? "border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
                                : "bg-emerald-800 text-white hover:bg-emerald-700"
                            }`}
                          >
                            Mark {nextStatus}
                          </button>
                        );
                      })}
                  </div>

                  {canUpdateOrders && !canApproveOrders ? (
                    <p className="text-[11px] text-stone-500">
                      Order approval (moving to Confirmed) is restricted to a
                      Super Admin. You can still update other statuses,
                      payment, and delivery details.
                    </p>
                  ) : null}

                  {pendingTerminalStatus ? (
                    <div className="flex flex-wrap items-center gap-2 border-t border-stone-200 pt-2.5">
                      <input
                        type="text"
                        required
                        aria-label={`Reason for ${pendingTerminalStatus}`}
                        value={cancelReturnReason}
                        onChange={(e) => setCancelReturnReason(e.target.value)}
                        placeholder={`Required: reason for ${pendingTerminalStatus}...`}
                        className="min-w-[220px] flex-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleTransitionStatus(pendingTerminalStatus)
                        }
                        className="inline-flex min-h-11 items-center rounded-lg bg-rose-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 sm:min-h-0 sm:px-3"
                      >
                        Confirm {pendingTerminalStatus}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingTerminalStatus(null)}
                        className="inline-flex min-h-11 items-center rounded-lg border border-stone-300 bg-white px-4 py-1.5 text-xs text-stone-700 sm:min-h-0 sm:px-3"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Customer + Line Items */}
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-stone-200 p-3.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Customer Details
                </h3>
                <div className="mt-2 space-y-1 text-xs text-stone-700">
                  <div className="text-sm font-semibold text-stone-900">
                    {selectedOrder.customer.name}
                  </div>
                  <div>{selectedOrder.customer.phone}</div>
                  <div>{selectedOrder.customer.deliveryAddress}</div>
                  <div className="font-medium text-stone-800">
                    {selectedOrder.customer.city}
                  </div>
                  {selectedOrder.customer.isMasked ? (
                    <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
                      Contact details masked for {ROLE_DEFINITIONS[role].label}.
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-stone-200 md:col-span-2">
                <table className="min-w-full divide-y divide-stone-200 text-xs">
                  <thead className="bg-stone-50 text-left font-semibold uppercase text-stone-500">
                    <tr>
                      <th className="px-3 py-2">Item</th>
                      <th className="px-3 py-2">Qty</th>
                      <th className="px-3 py-2">Meters</th>
                      <th className="px-3 py-2 text-right">Unit Price</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 bg-white">
                    {selectedOrder.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2">
                          <div className="font-medium text-stone-900">
                            {item.productName}
                          </div>
                          <div className="text-[11px] text-stone-500">
                            {item.itemLabel} ·{" "}
                            <span className="font-mono">{item.sku}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 tabular-nums">
                          {item.quantity}
                        </td>
                        <td className="px-3 py-2 tabular-nums text-stone-600">
                          {item.meters}m
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatCurrency(item.unitPrice)}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {formatCurrency(item.quantity * item.unitPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="space-y-1 border-t border-stone-200 bg-stone-50 px-3 py-2.5 text-xs">
                  <div className="flex justify-between text-stone-600">
                    <span>Subtotal</span>
                    <span>{formatCurrency(selectedOrder.subtotal)}</span>
                  </div>
                  {selectedOrder.discountAmount > 0 ? (
                    <div className="flex justify-between text-emerald-700">
                      <span>
                        Discount{" "}
                        {selectedOrder.promotionCode
                          ? `(${selectedOrder.promotionCode})`
                          : ""}
                      </span>
                      <span>
                        -{formatCurrency(selectedOrder.discountAmount)}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-stone-600">
                    <span>Delivery Fee</span>
                    <span>{formatCurrency(selectedOrder.deliveryFee)}</span>
                  </div>
                  <div className="flex justify-between border-t border-stone-200 pt-1 text-sm font-semibold text-stone-900">
                    <span>Order Total</span>
                    <span>{formatCurrency(selectedOrder.totalAmount)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment, Delivery & Internal Notes */}
            <form
              onSubmit={handleSavePaymentAndDelivery}
              className="space-y-4 rounded-xl border border-stone-200 p-4 print:hidden"
            >
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-stone-500" />
                <h3 className="text-sm font-semibold text-stone-900">
                  Payment, Delivery &amp; Internal Notes
                </h3>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label
                    htmlFor="ord-pay-method"
                    className="block text-xs font-medium text-stone-700"
                  >
                    Payment Method
                  </label>
                  <select
                    id="ord-pay-method"
                    disabled={!canUpdateOrders}
                    value={payMethod}
                    onChange={(e) =>
                      setPayMethod(e.target.value as PaymentMethod)
                    }
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-stone-100"
                  >
                    <option value="Cash on Delivery">Cash on Delivery</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="WhatsApp Manual">WhatsApp Manual</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ord-pay-status"
                    className="block text-xs font-medium text-stone-700"
                  >
                    Payment Status
                  </label>
                  <select
                    id="ord-pay-status"
                    disabled={!canUpdateOrders}
                    value={payStatus}
                    onChange={(e) =>
                      setPayStatus(e.target.value as PaymentStatus)
                    }
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-stone-100"
                  >
                    <option value="Unpaid">Unpaid</option>
                    <option value="Pending Verification">
                      Pending Verification
                    </option>
                    <option value="Collected">Collected / Settled</option>
                    <option value="Refunded">Refunded</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ord-del-fee"
                    className="block text-xs font-medium text-stone-700"
                  >
                    Delivery Fee (PKR)
                  </label>
                  <input
                    id="ord-del-fee"
                    type="number"
                    min={0}
                    disabled={!canUpdateOrders}
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs disabled:bg-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ord-tracking"
                    className="block text-xs font-medium text-stone-700"
                  >
                    Courier Tracking / Ref
                  </label>
                  <input
                    id="ord-tracking"
                    type="text"
                    disabled={!canUpdateOrders}
                    value={trackingRef}
                    onChange={(e) => setTrackingRef(e.target.value)}
                    placeholder="e.g., TCS-77894120"
                    className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 font-mono text-xs disabled:bg-stone-100"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="ord-assigned"
                    className="block text-xs font-medium text-stone-700"
                  >
                    Assigned Staff Member
                  </label>
                  <select
                    id="ord-assigned"
                    disabled={!canUpdateOrders}
                    value={assignedStaffId}
                    onChange={(e) => setAssignedStaffId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs disabled:bg-stone-100"
                  >
                    <option value="">Unassigned</option>
                    {staffUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="ord-notes"
                    className="block text-xs font-medium text-stone-700"
                  >
                    Internal Staff Notes
                  </label>
                  <textarea
                    id="ord-notes"
                    rows={2}
                    disabled={!canUpdateOrders}
                    value={internalNotes}
                    onChange={(e) => setInternalNotes(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs disabled:bg-stone-100"
                  />
                </div>
              </div>

              {canUpdateOrders ? (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex min-h-11 items-center rounded-lg bg-stone-900 px-5 py-2 text-xs font-semibold text-white hover:bg-stone-800 sm:min-h-0"
                  >
                    Save Payment &amp; Delivery Details
                  </button>
                </div>
              ) : null}
            </form>

            {/* Status Change History */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Status Change History
              </h3>
              <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
                {selectedOrder.statusHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-stone-900">
                        {entry.fromStatus
                          ? `${entry.fromStatus} → ${entry.toStatus}`
                          : entry.toStatus}
                      </span>
                      {entry.note ? (
                        <p className="mt-0.5 text-stone-600">{entry.note}</p>
                      ) : null}
                    </div>
                    <div className="text-right text-[11px] text-stone-500">
                      <div>{entry.actorName}</div>
                      <div>{formatDateTime(entry.timestamp)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import { Eye, Lock, Repeat, Search, Users } from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { formatCurrency, formatDate } from "@/lib/format";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import {
  CustomerDetailView,
  customerService,
  CustomerSummaryView,
} from "@/services/customerService";
import {
  AccessDenied,
  Badge,
  Card,
  Modal,
  PageHeader,
  StatCard,
} from "@/components/ui/Primitives";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";

export default function CustomersPage() {
  const { can, role, dataVersion, bumpDataVersion, notify } = useAdminAuth();

  const [customers, setCustomers] = useState<CustomerSummaryView[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [segmentFilter, setSegmentFilter] = useState<"all" | "repeat" | "new">(
    "all"
  );
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerDetailView | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [notesDraft, setNotesDraft] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  const hasAccess =
    can("customers:view_full") || can("customers:view_limited");

  useEffect(() => {
    if (!hasAccess) return;
    let active = true;
    customerService.listCustomers(role).then((rows) => {
      if (!active) return;
      setCustomers(rows);
    });
    return () => {
      active = false;
    };
  }, [hasAccess, role, dataVersion]);

  if (!hasAccess) {
    return (
      <AccessDenied
        roleLabel={ROLE_DEFINITIONS[role].label}
        sectionName="Customer Management"
      />
    );
  }

  const canViewFull = can("customers:view_full");
  const canWriteNotes = can("customers:write_notes");

  const repeatCount = customers.filter((c) => c.isRepeatCustomer).length;
  const repeatRate =
    customers.length > 0
      ? Math.round((repeatCount / customers.length) * 100)
      : 0;

  const filteredCustomers = customers.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q);
    const matchesSegment =
      segmentFilter === "all" ||
      (segmentFilter === "repeat" && c.isRepeatCustomer) ||
      (segmentFilter === "new" && !c.isRepeatCustomer);
    return matchesSearch && matchesSegment;
  });

  const openDetail = async (customerId: string) => {
    try {
      const detail = await customerService.getCustomerDetail(customerId, role);
      setSelectedCustomer(detail);
      setNotesDraft(detail.notes);
      setDetailOpen(true);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Could not load customer.",
        "error"
      );
    }
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    setSavingNotes(true);
    try {
      await customerService.updateCustomerNotes(selectedCustomer.id, notesDraft);
      const refreshed = await customerService.getCustomerDetail(
        selectedCustomer.id,
        role
      );
      setSelectedCustomer(refreshed);
      bumpDataVersion();
      notify(`Saved operational notes for ${selectedCustomer.name}.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to save notes.",
        "error"
      );
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Customer directory, repeat purchase frequency, order history, and operational notes."
      />

      {!canViewFull ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <Lock className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Personal contact details (phone numbers, street addresses, and
            internal customer notes) are restricted for{" "}
            <strong>{ROLE_DEFINITIONS[role].label}</strong>.
          </span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Customers"
          value={customers.length}
          subtext="Unique customer records"
          icon={<Users className="h-4 w-4 text-stone-500" />}
        />
        <StatCard
          label="Repeat Customers"
          value={repeatCount}
          subtext={`${repeatRate}% repeat purchase rate (2+ qualifying orders)`}
          icon={<Repeat className="h-4 w-4 text-emerald-700" />}
          tone="success"
        />
        <StatCard
          label="Top Delivery City"
          value={customers[0]?.city ?? "—"}
          subtext="Highest customer spend concentration"
        />
      </div>

      {/* Filters */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="search"
              aria-label="Search customers by name, city, or phone"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, city, phone..."
              className="w-full rounded-lg border border-stone-300 py-1.5 pl-9 pr-3 text-sm"
            />
          </div>

          <select
            aria-label="Filter customers by segment"
            value={segmentFilter}
            onChange={(e) =>
              setSegmentFilter(e.target.value as "all" | "repeat" | "new")
            }
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="all">All Customers</option>
            <option value="repeat">Repeat Customers (2+ Orders)</option>
            <option value="new">Single-Order / New</option>
          </select>
        </div>
      </Card>

      {/* Customer Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-stone-200 text-sm">
            <thead className="bg-stone-50 text-left text-xs font-semibold uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Phone &amp; City</th>
                <th className="px-4 py-3">Segment</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3 text-right">Total Spend</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {filteredCustomers.map((customer) => (
                <tr key={customer.id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3">
                    <div className="font-medium text-stone-900">
                      {customer.name}
                    </div>
                    <div className="text-xs text-stone-500">
                      Customer since {formatDate(customer.createdAt)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-700">
                    <div>{customer.phone}</div>
                    <div className="text-stone-500">{customer.city}</div>
                  </td>
                  <td className="px-4 py-3">
                    {customer.isRepeatCustomer ? (
                      <Badge tone="emerald">Repeat Buyer</Badge>
                    ) : (
                      <Badge tone="slate">Standard</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums text-stone-700">
                    <div className="font-semibold text-stone-900">
                      {customer.qualifyingOrderCount} qualifying
                    </div>
                    <div className="text-stone-500">
                      {customer.orderCount} total
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-stone-900">
                    {formatCurrency(customer.totalSpent)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openDetail(customer.id)}
                      className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100 sm:min-h-0 sm:px-2.5"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View Profile
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Customer Detail Modal */}
      <Modal
        open={detailOpen && selectedCustomer !== null}
        onClose={() => setDetailOpen(false)}
        title={selectedCustomer?.name ?? "Customer"}
        subtitle={
          selectedCustomer
            ? `Customer since ${formatDate(selectedCustomer.createdAt)} · ${selectedCustomer.city}`
            : undefined
        }
        maxWidthClass="max-w-3xl"
      >
        {selectedCustomer ? (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-stone-200 p-4 text-xs">
                <h3 className="font-semibold uppercase tracking-wider text-stone-500">
                  Contact &amp; Delivery
                </h3>
                <dl className="mt-3 space-y-2">
                  <div>
                    <dt className="text-stone-500">Phone</dt>
                    <dd className="font-medium text-stone-900">
                      {selectedCustomer.phone}
                    </dd>
                  </div>
                  {selectedCustomer.email ? (
                    <div>
                      <dt className="text-stone-500">Email</dt>
                      <dd className="font-medium text-stone-900">
                        {selectedCustomer.email}
                      </dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="text-stone-500">Delivery Address</dt>
                    <dd className="font-medium text-stone-900">
                      {selectedCustomer.deliveryAddress}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl border border-stone-200 p-4 text-xs">
                <h3 className="font-semibold uppercase tracking-wider text-stone-500">
                  Purchase Frequency
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-stone-50 p-3">
                    <div className="text-stone-500">Total Spend</div>
                    <div className="mt-1 text-lg font-semibold text-stone-900">
                      {formatCurrency(selectedCustomer.totalSpent)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-stone-50 p-3">
                    <div className="text-stone-500">Qualifying Orders</div>
                    <div className="mt-1 text-lg font-semibold text-stone-900">
                      {selectedCustomer.qualifyingOrderCount}
                    </div>
                  </div>
                </div>
                <div className="mt-3">
                  {selectedCustomer.isRepeatCustomer ? (
                    <Badge tone="emerald">
                      Repeat Customer ({selectedCustomer.qualifyingOrderCount}{" "}
                      orders)
                    </Badge>
                  ) : (
                    <Badge tone="slate">Single-Order Customer</Badge>
                  )}
                </div>
              </div>
            </div>

            {/* Operational Notes */}
            <form
              onSubmit={handleSaveNotes}
              className="space-y-2 rounded-xl border border-stone-200 p-4"
            >
              <label
                htmlFor="cust-notes"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-500"
              >
                Operational Notes
              </label>
              <textarea
                id="cust-notes"
                rows={2}
                disabled={!canWriteNotes}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Delivery preferences, sizing feedback, or verification notes..."
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs disabled:bg-stone-100"
              />
              {canWriteNotes ? (
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingNotes}
                    className="inline-flex min-h-11 items-center rounded-lg bg-emerald-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 sm:min-h-0"
                  >
                    {savingNotes ? "Saving..." : "Save Notes"}
                  </button>
                </div>
              ) : null}
            </form>

            {/* Order History */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Order History ({selectedCustomer.orders.length})
              </h3>
              <div className="overflow-hidden rounded-xl border border-stone-200">
                <table className="min-w-full divide-y divide-stone-200 text-xs">
                  <thead className="bg-stone-50 text-left font-semibold uppercase text-stone-500">
                    <tr>
                      <th className="px-3 py-2">Order #</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Payment</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 bg-white">
                    {selectedCustomer.orders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="px-3 py-2 font-mono font-semibold text-stone-900">
                          {ord.orderNumber}
                        </td>
                        <td className="px-3 py-2 text-stone-600">
                          {formatDate(ord.createdAt)}
                        </td>
                        <td className="px-3 py-2">
                          <OrderStatusBadge status={ord.status} />
                        </td>
                        <td className="px-3 py-2 text-stone-600">
                          {ord.paymentMethod} ({ord.paymentStatus})
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {formatCurrency(ord.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

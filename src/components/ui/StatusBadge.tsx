"use client";

import React from "react";
import { OrderStatus, PaymentStatus, ProductStatus } from "@/types/domain";
import { Badge, BadgeTone } from "./Primitives";

const ORDER_STATUS_TONES: Record<OrderStatus, BadgeTone> = {
  New: "sky",
  "Pending Confirmation": "amber",
  Confirmed: "indigo",
  Processing: "indigo",
  Dispatched: "sky",
  Delivered: "emerald",
  Cancelled: "rose",
  Returned: "rose",
};

const PAYMENT_STATUS_TONES: Record<PaymentStatus, BadgeTone> = {
  Unpaid: "slate",
  "Pending Verification": "amber",
  Collected: "emerald",
  Refunded: "rose",
};

const PRODUCT_STATUS_TONES: Record<ProductStatus, BadgeTone> = {
  published: "emerald",
  draft: "amber",
  archived: "slate",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={ORDER_STATUS_TONES[status]}>{status}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={PAYMENT_STATUS_TONES[status]}>{status}</Badge>;
}

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  const label =
    status === "published"
      ? "Published"
      : status === "draft"
        ? "Draft"
        : "Archived";
  return <Badge tone={PRODUCT_STATUS_TONES[status]}>{label}</Badge>;
}

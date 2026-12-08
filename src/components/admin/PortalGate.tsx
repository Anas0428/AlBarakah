"use client";

import React from "react";
import { notFound, useParams } from "next/navigation";

export function PortalGate({ children }: { children: React.ReactNode }) {
  const { portal } = useParams<{ portal: string }>();
  if (portal !== "admin" && portal !== "manager") {
    notFound();
  }
  return children;
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { RootShellSwitcher } from "@/components/layout/RootShellSwitcher";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Albarakah Textile — Storefront & Admin Portal",
  description:
    "Albarakah Textile online clothing storefront with WhatsApp checkout and protected store administration portal.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-stone-50 font-sans text-stone-900">
        <Suspense fallback={<div className="min-h-screen bg-stone-50" />}>
          <RootShellSwitcher>{children}</RootShellSwitcher>
        </Suspense>
      </body>
    </html>
  );
}

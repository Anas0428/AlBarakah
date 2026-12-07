import { connection, NextResponse } from "next/server";
import { getDb } from "@/server/db";

export async function GET() {
  await connection();
  try {
    const db = getDb();
    const products = (
      db.prepare("SELECT COUNT(*) as c FROM products").get() as { c: number }
    ).c;
    const orders = (
      db.prepare("SELECT COUNT(*) as c FROM orders").get() as { c: number }
    ).c;
    const customers = (
      db.prepare("SELECT COUNT(*) as c FROM customers").get() as { c: number }
    ).c;
    return NextResponse.json({
      status: "ok",
      database: "sqlite",
      counts: { products, orders, customers },
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        error: err instanceof Error ? err.message : "Database error",
      },
      { status: 500 }
    );
  }
}

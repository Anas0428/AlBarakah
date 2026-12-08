import { connection, NextResponse } from "next/server";
import { getDatabaseMode, readDbSnapshot } from "@/server/db";

export async function GET() {
  await connection();
  try {
    const db = await readDbSnapshot();
    return NextResponse.json({
      status: "ok",
      database: getDatabaseMode(),
      counts: {
        products: db.products.length,
        orders: db.orders.length,
        customers: db.customers.length,
      },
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

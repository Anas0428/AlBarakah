import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth";
import { mutateDb } from "@/server/db";
import { ProductStatus } from "@/types/domain";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin("catalog:publish_archive");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: { status?: ProductStatus };
  try {
    body = (await req.json()) as { status?: ProductStatus };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!body.status || !["draft", "published", "archived"].includes(body.status)) {
    return NextResponse.json({ error: "Invalid product status." }, { status: 400 });
  }

  try {
    const product = await mutateDb((db) => {
      const idx = db.products.findIndex((p) => p.id === id);
      if (idx === -1) throw new Error("Product not found.");
      db.products[idx] = {
        ...db.products[idx],
        status: body.status!,
        visibility: body.status === "published" ? "visible" : "hidden",
        updatedAt: new Date().toISOString(),
      };
      return db.products[idx];
    });
    return NextResponse.json({ product });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Product not found." },
      { status: 404 }
    );
  }
}

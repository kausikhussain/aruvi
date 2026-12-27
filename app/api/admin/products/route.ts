import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, runInTransaction } from "@/lib/db/client";
import { requireAdminSession } from "@/lib/server/adminAuth";

const PatchProductSchema = z.object({
  id: z.string().min(1),
  publicationStatus: z.enum(["published", "unpublished"]).optional(),
  pricePaise: z.number().int().nonnegative().optional(),
  variantStock: z
    .object({
      sku: z.string().min(1),
      stockQty: z.number().int().nonnegative(),
    })
    .optional(),
});

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = getDb();
  const products = db
    .prepare(
      `SELECT p.*, c.name AS category_name
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ORDER BY p.is_demo_fixture ASC, p.name ASC`
    )
    .all();

  const variants = db.prepare("SELECT * FROM product_variants ORDER BY product_id, size_label").all();
  return NextResponse.json({ products, variants });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = PatchProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid product patch payload." }, { status: 400 });
  }

  const { id, publicationStatus, pricePaise, variantStock } = parsed.data;
  const result = runInTransaction((db) => {
    const existing = db.prepare("SELECT id FROM products WHERE id = ?").get(id) as
      | { id: string }
      | undefined;
    if (!existing) {
      return { ok: false as const, error: "Product not found." };
    }

    const now = new Date().toISOString();
    if (publicationStatus) {
      db.prepare("UPDATE products SET publication_status = ?, updated_at = ? WHERE id = ?").run(
        publicationStatus,
        now,
        id
      );
    }
    if (typeof pricePaise === "number") {
      db.prepare("UPDATE products SET price_paise = ?, updated_at = ? WHERE id = ?").run(
        pricePaise,
        now,
        id
      );
    }
    if (variantStock) {
      db.prepare(
        "UPDATE product_variants SET stock_qty = ? WHERE product_id = ? AND sku = ?"
      ).run(variantStock.stockQty, id, variantStock.sku);
    }

    db.prepare(
      `INSERT INTO admin_audit_logs (actor, action, target_type, target_id, payload_json, created_at)
       VALUES (?, 'product.update', 'product', ?, ?, ?)`
    ).run(auth.actor, id, JSON.stringify({ publicationStatus, pricePaise, variantStock }), now);

    const updated = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
    return { ok: true as const, product: updated };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 404 });
  }
  return NextResponse.json({ ok: true, product: result.product });
}

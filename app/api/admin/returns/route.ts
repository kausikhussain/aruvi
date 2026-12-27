import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { requireAdminSession } from "@/lib/server/adminAuth";
import { processReturnAdmin } from "@/lib/server/ordersStore";

const ReturnPatchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["requested", "approved", "rejected", "refunded"]),
  approvedRefundPaise: z.number().int().nonnegative().optional(),
  merchantNote: z.string().trim().max(400).optional(),
  restock: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = getDb();
  const returns = db
    .prepare(
      `SELECT r.*, o.order_number, o.customer_name
       FROM return_requests r
       INNER JOIN orders o ON o.id = r.order_id
       ORDER BY r.created_at DESC
       LIMIT 100`
    )
    .all();

  return NextResponse.json({ returns });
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

  const parsed = ReturnPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid return update payload." }, { status: 400 });
  }

  const res = processReturnAdmin({
    returnId: parsed.data.id,
    status: parsed.data.status,
    approvedRefundPaise: parsed.data.approvedRefundPaise,
    merchantNote: parsed.data.merchantNote,
    restock: parsed.data.restock,
    actor: auth.actor,
  });

  if (!res.ok || !res.returnRequest) {
    return NextResponse.json(
      { error: res.error || "Unable to process return request." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, returnRequest: res.returnRequest });
}

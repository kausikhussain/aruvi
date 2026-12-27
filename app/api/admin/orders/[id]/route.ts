import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/server/adminAuth";
import { fulfilOrderAdmin } from "@/lib/server/ordersStore";

const FulfilPatchSchema = z.object({
  fulfilmentStatus: z.enum(["unfulfilled", "packed", "shipped", "delivered", "cancelled"]),
  carrierName: z.string().trim().max(80).optional(),
  trackingNumber: z.string().trim().max(80).optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = FulfilPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid fulfilment update payload." }, { status: 400 });
  }

  const res = fulfilOrderAdmin({
    orderId: id,
    fulfilmentStatus: parsed.data.fulfilmentStatus,
    carrierName: parsed.data.carrierName,
    trackingNumber: parsed.data.trackingNumber,
    actor: auth.actor,
  });

  if (!res.ok || !res.order) {
    return NextResponse.json(
      { error: res.error || "Unable to update order fulfilment." },
      { status: 409 }
    );
  }

  return NextResponse.json({ ok: true, order: res.order });
}

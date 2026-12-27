import { NextResponse } from "next/server";
import { z } from "zod";
import { cancelOrderAuthorized } from "@/lib/server/ordersStore";

const CancelSchema = z.object({
  token: z.string().min(1),
  reason: z.string().trim().max(240).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request JSON." }, { status: 400 });
  }

  const parsed = CancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Authorization token required." }, { status: 400 });
  }

  const res = await cancelOrderAuthorized(
    id,
    parsed.data.token,
    parsed.data.reason || "Customer requested pre-dispatch cancellation."
  );

  if (!res.ok || !res.order) {
    return NextResponse.json(
      { error: res.error || "Unable to cancel order." },
      { status: res.error?.includes("unauthorized") ? 403 : 409 }
    );
  }

  return NextResponse.json({
    ok: true,
    order: {
      id: res.order.id,
      status: res.order.status,
      fulfilmentStatus: res.order.fulfilmentStatus,
      cancelledAt: res.order.cancelledAt,
      history: res.order.history,
    },
  });
}

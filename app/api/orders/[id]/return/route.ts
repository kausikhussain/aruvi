import { NextResponse } from "next/server";
import { z } from "zod";
import { createReturnRequestAuthorized } from "@/lib/server/ordersStore";

const ReturnSchema = z.object({
  token: z.string().min(1),
  resolutionType: z.enum(["return_refund", "exchange"]),
  reason: z.string().trim().min(5, "Please describe the reason for your return or exchange.").max(400),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        size: z.string().optional(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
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

  const parsed = ReturnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid return request payload." },
      { status: 400 }
    );
  }

  const res = await createReturnRequestAuthorized({
    orderId: id,
    accessToken: parsed.data.token,
    resolutionType: parsed.data.resolutionType,
    reason: parsed.data.reason,
    items: parsed.data.items,
  });

  if (!res.ok || !res.returnRequest) {
    return NextResponse.json(
      { error: res.error || "Unable to submit return request." },
      { status: res.error?.includes("unauthorized") ? 403 : 409 }
    );
  }

  return NextResponse.json({ ok: true, returnRequest: res.returnRequest }, { status: 201 });
}

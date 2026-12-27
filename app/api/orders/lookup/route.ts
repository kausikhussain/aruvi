import { NextResponse } from "next/server";
import { z } from "zod";
import { lookupOrderForCustomer } from "@/lib/server/ordersStore";

const LookupSchema = z.object({
  orderNumber: z.string().trim().min(4),
  email: z.string().trim().email(),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed request JSON." }, { status: 400 });
  }

  const parsed = LookupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter both your order number (e.g. ARV-00001) and billing email." },
      { status: 400 }
    );
  }

  const order = await lookupOrderForCustomer(parsed.data.orderNumber, parsed.data.email);
  if (!order) {
    return NextResponse.json(
      { error: "No matching order found for that order number and email address." },
      { status: 403 }
    );
  }

  return NextResponse.json({
    orderId: order.id,
    orderNumber: order.orderNumber,
    accessToken: order.accessToken,
    trackingPath: `/orders/${order.id}?token=${encodeURIComponent(order.accessToken)}`,
  });
}

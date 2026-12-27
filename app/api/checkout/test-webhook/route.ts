import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerCommerceMode } from "@/content/merchant";
import { getOrderByIdAuthorized } from "@/lib/server/ordersStore";
import {
  getWebhookSecret,
  handleRazorpayWebhook,
  signWebhookBody,
} from "@/lib/server/razorpayWebhook";

const TestWebhookSchema = z.object({
  orderId: z.string().min(1),
  accessToken: z.string().min(1),
  event: z.enum(["payment.captured", "payment.failed"]),
  repeatCount: z.number().int().min(1).max(3).default(2),
});

export async function POST(req: Request) {
  if (getServerCommerceMode() !== "test-adapter") {
    return NextResponse.json(
      { error: "Test webhook replay is disabled outside explicit test-adapter harness mode." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = TestWebhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid webhook simulation request." }, { status: 400 });
  }

  const order = await getOrderByIdAuthorized(parsed.data.orderId, parsed.data.accessToken);
  if (!order) {
    return NextResponse.json({ error: "Order authorization failed." }, { status: 403 });
  }

  const secret = getWebhookSecret();
  if (!secret) {
    return NextResponse.json({ error: "Webhook secret missing." }, { status: 503 });
  }

  const eventId = `evt_demo_${crypto.randomBytes(4).toString("hex")}`;
  const payload = JSON.stringify({
    event: parsed.data.event,
    payload: {
      payment: {
        entity: {
          id: `pay_wh_${crypto.randomBytes(5).toString("hex")}`,
          order_id: order.providerOrderId,
          error_description:
            parsed.data.event === "payment.failed"
              ? "Simulated bank decline in demo webhook."
              : undefined,
        },
      },
    },
  });
  const sig = signWebhookBody(payload, secret);

  const deliveries = [];
  for (let i = 0; i < parsed.data.repeatCount; i++) {
    deliveries.push(await handleRazorpayWebhook(payload, sig, eventId));
  }

  const updated = await getOrderByIdAuthorized(order.id, order.accessToken);

  return NextResponse.json({
    eventId,
    deliveries,
    order: updated
      ? {
          id: updated.id,
          orderNumber: updated.orderNumber,
          status: updated.status,
          stockDecremented: updated.stockDecremented,
          history: updated.history,
          confirmationEmailStatus: updated.confirmationEmailStatus,
        }
      : null,
  });
}

import crypto from "node:crypto";
import { getServerCommerceMode } from "@/content/merchant";
import { transitionOrderState } from "./ordersStore";

export interface WebhookHandleResult {
  readonly status: number;
  readonly body: {
    readonly ok: boolean;
    readonly duplicateIgnored?: boolean;
    readonly orderStatus?: string;
    readonly stockDecremented?: boolean;
    readonly error?: string;
  };
}

export function getWebhookSecret(): string | null {
  if (process.env.RAZORPAY_WEBHOOK_SECRET) {
    return process.env.RAZORPAY_WEBHOOK_SECRET;
  }
  if (getServerCommerceMode() === "test-adapter") {
    return process.env.TEST_WEBHOOK_SECRET || "aruvi-local-test-webhook-secret";
  }
  return null;
}

export function signWebhookBody(rawBody: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature) return false;
  const expected = signWebhookBody(rawBody, secret);
  if (expected.length !== signature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(signature, "utf8"));
}

interface ParsedWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        error_description?: string;
      };
    };
  };
}

export async function handleRazorpayWebhook(
  rawBody: string,
  signatureHeader: string | null,
  eventIdHeader: string | null
): Promise<WebhookHandleResult> {
  const secret = getWebhookSecret();
  if (!secret) {
    return {
      status: 503,
      body: { ok: false, error: "Webhook secret is not configured." },
    };
  }

  if (!verifyWebhookSignature(rawBody, signatureHeader, secret)) {
    return {
      status: 400,
      body: { ok: false, error: "Invalid webhook HMAC signature." },
    };
  }

  let parsed: ParsedWebhookPayload;
  try {
    parsed = JSON.parse(rawBody) as ParsedWebhookPayload;
  } catch {
    return { status: 400, body: { ok: false, error: "Malformed JSON webhook body." } };
  }

  const eventName = parsed.event ?? "";
  const paymentEntity = parsed.payload?.payment?.entity;
  const providerOrderId = paymentEntity?.order_id;
  const paymentId = paymentEntity?.id;
  const eventId =
    eventIdHeader ||
    `wh_${eventName}_${providerOrderId ?? "none"}_${paymentId ?? "none"}`;

  if (!providerOrderId) {
    return { status: 400, body: { ok: false, error: "Missing order_id in webhook entity." } };
  }

  if (eventName === "payment.captured") {
    const res = await transitionOrderState({
      providerOrderId,
      eventId,
      nextStatus: "paid",
      paymentId,
      note: `Verified webhook payment.captured (${paymentId ?? "no-id"}).`,
    });
    if (!res.ok || !res.order) {
      return { status: 404, body: { ok: false, error: res.error ?? "Order not found." } };
    }
    return {
      status: 200,
      body: {
        ok: true,
        duplicateIgnored: Boolean(res.duplicateIgnored),
        orderStatus: res.order.status,
        stockDecremented: res.order.stockDecremented,
      },
    };
  }

  if (eventName === "payment.failed") {
    const res = await transitionOrderState({
      providerOrderId,
      eventId,
      nextStatus: "failed",
      paymentId,
      note: paymentEntity?.error_description || "Webhook reported payment.failed.",
    });
    if (!res.ok || !res.order) {
      return { status: 404, body: { ok: false, error: res.error ?? "Order not found." } };
    }
    return {
      status: 200,
      body: {
        ok: true,
        duplicateIgnored: Boolean(res.duplicateIgnored),
        orderStatus: res.order.status,
        stockDecremented: res.order.stockDecremented,
      },
    };
  }

  return { status: 200, body: { ok: true, duplicateIgnored: false } };
}

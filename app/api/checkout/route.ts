import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerCommerceMode } from "@/content/merchant";
import { buildAuthoritativeQuote } from "@/lib/server/quoteEngine";
import {
  InsufficientStockError,
  createOrderRecord,
  getLiveVariantAvailabilityMap,
  getOrderByIdAuthorized,
  getReservedStockCounts,
  signTestAdapterPayment,
  transitionOrderState,
  verifyRazorpayOrTestSignature,
} from "@/lib/server/ordersStore";

const CheckoutPostSchema = z.object({
  idempotencyKey: z.string().min(6).max(80).optional(),
  shippingMethod: z.enum(["standard", "express"]).optional(),
  expectedGrandTotalPaise: z.number().int().nonnegative().optional(),
  customer: z.object({
    fullName: z.string().trim().min(2, "Full name is required."),
    email: z.string().trim().email("Enter a valid email address."),
    phone: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number."),
    addressLine1: z.string().trim().min(4, "Street address is required."),
    addressLine2: z.string().trim().optional(),
    city: z.string().trim().min(2, "City is required."),
    state: z.string().trim().min(2, "State is required."),
    pinCode: z
      .string()
      .trim()
      .regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit PIN code."),
  }),
  items: z
    .array(
      z.object({
        uid: z.string().optional(),
        productId: z.string().min(1),
        quantity: z.number().int().positive().max(20),
        size: z.string().optional(),
        sectionSource: z.string().optional(),
        bundleGroupId: z.string().optional(),
        bundleLabel: z.string().optional(),
        bundleRequiredCount: z.number().int().positive().optional(),
        expectedUnitPricePaise: z.number().int().nonnegative().optional(),
      })
    )
    .min(1)
    .max(100),
});

const CheckoutPutSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("verify"),
    orderId: z.string().min(1),
    accessToken: z.string().min(1),
    razorpay_order_id: z.string().min(1),
    razorpay_payment_id: z.string().min(1),
    razorpay_signature: z.string().min(1),
  }),
  z.object({
    action: z.literal("test_capture"),
    orderId: z.string().min(1),
    accessToken: z.string().min(1),
  }),
  z.object({
    action: z.literal("simulate_failure"),
    orderId: z.string().min(1),
    accessToken: z.string().min(1),
    reason: z.string().optional(),
  }),
  z.object({
    action: z.literal("cancel"),
    orderId: z.string().min(1),
    accessToken: z.string().min(1),
  }),
  z.object({
    action: z.literal("retry"),
    orderId: z.string().min(1),
    accessToken: z.string().min(1),
  }),
]);

export async function POST(req: Request) {
  const mode = getServerCommerceMode();
  if (mode === "unconfigured" || mode === "enquiry") {
    return NextResponse.json(
      {
        error:
          mode === "enquiry"
            ? "Online checkout is disabled when COMMERCE_MODE=enquiry."
            : "Payment credentials are not configured on the server. Payment creation is disabled.",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed checkout JSON." }, { status: 400 });
  }

  const parsed = CheckoutPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid checkout payload.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const [reserved, liveAvail] = await Promise.all([
    getReservedStockCounts(),
    getLiveVariantAvailabilityMap(),
  ]);
  const quoteResult = buildAuthoritativeQuote(
    parsed.data.items,
    parsed.data.customer.pinCode,
    parsed.data.expectedGrandTotalPaise,
    reserved,
    parsed.data.shippingMethod ?? "standard",
    liveAvail
  );

  if (!quoteResult.ok) {
    const isConflict = quoteResult.conflicts.some(
      (c) => c.reason === "stale_price" || c.reason === "insufficient_stock"
    );
    const isUnserviceable = quoteResult.conflicts.some((c) => c.reason === "unserviceable_pin");
    return NextResponse.json(
      {
        error: quoteResult.error,
        conflicts: quoteResult.conflicts,
      },
      { status: isConflict ? 409 : isUnserviceable ? 422 : 400 }
    );
  }

  const { quote } = quoteResult;
  const idempotencyKey =
    parsed.data.idempotencyKey || `idem_${crypto.randomBytes(8).toString("hex")}`;

  if (mode === "razorpay") {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Razorpay keys are not configured on the server." },
        { status: 503 }
      );
    }

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      },
      body: JSON.stringify({
        amount: quote.grandTotalPaise,
        currency: "INR",
        receipt: `aruvi-${idempotencyKey.slice(0, 24)}`,
      }),
    });

    if (!rzpRes.ok) {
      return NextResponse.json(
        { error: "Failed to create Razorpay order." },
        { status: 502 }
      );
    }

    const rzpOrder = (await rzpRes.json()) as { id: string; amount: number; currency: string };
    try {
      const { order, reusedExisting } = await createOrderRecord({
        idempotencyKey,
        provider: "razorpay",
        providerOrderId: rzpOrder.id,
        customer: parsed.data.customer,
        quote,
      });

      return NextResponse.json({
        orderId: order.id,
        orderNumber: order.orderNumber,
        accessToken: order.accessToken,
        provider: order.provider,
        providerOrderId: order.providerOrderId,
        amountPaise: order.quote.grandTotalPaise,
        currency: "INR",
        status: order.status,
        reusedExisting,
        quote: order.quote,
      });
    } catch (err) {
      if (err instanceof InsufficientStockError) {
        return NextResponse.json(
          { error: err.message, conflictProductId: err.productId, available: err.available },
          { status: 409 }
        );
      }
      throw err;
    }
  }

  // Test Payment Adapter (never active in unconfigured builds)
  const testOrderId = `test_ord_${crypto.randomBytes(6).toString("hex")}`;
  try {
    const { order, reusedExisting } = await createOrderRecord({
      idempotencyKey,
      provider: "test-adapter",
      providerOrderId: testOrderId,
      customer: parsed.data.customer,
      quote,
    });

    return NextResponse.json({
      orderId: order.id,
      orderNumber: order.orderNumber,
      accessToken: order.accessToken,
      provider: order.provider,
      providerOrderId: order.providerOrderId,
      amountPaise: order.quote.grandTotalPaise,
      currency: "INR",
      status: order.status,
      reusedExisting,
      quote: order.quote,
    });
  } catch (err) {
    if (err instanceof InsufficientStockError) {
      return NextResponse.json(
        { error: err.message, conflictProductId: err.productId, available: err.available },
        { status: 409 }
      );
    }
    throw err;
  }
}

export async function PUT(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed payment action JSON." }, { status: 400 });
  }

  const parsed = CheckoutPutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payment action payload." }, { status: 400 });
  }

  const order = await getOrderByIdAuthorized(parsed.data.orderId, parsed.data.accessToken);
  if (!order) {
    return NextResponse.json({ error: "Order authorization failed." }, { status: 403 });
  }

  const toClientSummary = (rec: NonNullable<Awaited<ReturnType<typeof transitionOrderState>>["order"]>) => ({
    id: rec.id,
    orderNumber: rec.orderNumber,
    provider: rec.provider,
    providerOrderId: rec.providerOrderId,
    paymentId: rec.paymentId,
    status: rec.status,
    stockDecremented: rec.stockDecremented,
    confirmationEmailStatus: rec.confirmationEmailStatus,
    quote: rec.quote,
    history: rec.history,
  });

  if (parsed.data.action === "verify") {
    const valid = verifyRazorpayOrTestSignature(
      order.provider,
      parsed.data.razorpay_order_id,
      parsed.data.razorpay_payment_id,
      parsed.data.razorpay_signature
    );
    if (!valid || parsed.data.razorpay_order_id !== order.providerOrderId) {
      return NextResponse.json(
        { verified: false, error: "Payment signature verification failed." },
        { status: 400 }
      );
    }

    const res = await transitionOrderState({
      orderId: order.id,
      eventId: `verify_${parsed.data.razorpay_payment_id}`,
      nextStatus: "paid",
      paymentId: parsed.data.razorpay_payment_id,
      note: `Server verified signature (${parsed.data.razorpay_payment_id}).`,
    });
    return NextResponse.json({
      verified: true,
      duplicateIgnored: Boolean(res.duplicateIgnored),
      order: res.order ? toClientSummary(res.order) : null,
    });
  }

  if (parsed.data.action === "test_capture") {
    if (getServerCommerceMode() !== "test-adapter" || order.provider !== "test-adapter") {
      return NextResponse.json(
        { error: "Test capture is disabled unless explicit test-adapter credentials are active." },
        { status: 403 }
      );
    }
    const paymentId = `pay_test_${crypto.randomBytes(5).toString("hex")}`;
    const sig = signTestAdapterPayment(order.providerOrderId, paymentId);
    const valid = verifyRazorpayOrTestSignature(
      "test-adapter",
      order.providerOrderId,
      paymentId,
      sig
    );
    if (!valid) {
      return NextResponse.json({ error: "Signature mismatch." }, { status: 500 });
    }
    const res = await transitionOrderState({
      orderId: order.id,
      eventId: `test_cap_${paymentId}`,
      nextStatus: "paid",
      paymentId,
      note: `Authorized via local demo test payment adapter (${paymentId}).`,
    });
    return NextResponse.json({
      verified: true,
      duplicateIgnored: Boolean(res.duplicateIgnored),
      order: res.order ? toClientSummary(res.order) : null,
    });
  }

  if (parsed.data.action === "simulate_failure") {
    const res = await transitionOrderState({
      orderId: order.id,
      eventId: `fail_${crypto.randomBytes(4).toString("hex")}`,
      nextStatus: "failed",
      note: parsed.data.reason || "Simulated authorization failure — bag retained cleanly.",
    });
    return NextResponse.json({ ok: true, order: res.order ? toClientSummary(res.order) : null });
  }

  if (parsed.data.action === "cancel") {
    const res = await transitionOrderState({
      orderId: order.id,
      eventId: `cancel_${crypto.randomBytes(4).toString("hex")}`,
      nextStatus: "cancelled",
      note: "Payment window dismissed by visitor — bag retained.",
    });
    return NextResponse.json({ ok: true, order: res.order ? toClientSummary(res.order) : null });
  }

  if (parsed.data.action === "retry") {
    const res = await transitionOrderState({
      orderId: order.id,
      eventId: `retry_${crypto.randomBytes(4).toString("hex")}`,
      nextStatus: "pending",
      note: "Opened fresh payment retry session.",
    });
    return NextResponse.json({ ok: true, order: res.order ? toClientSummary(res.order) : null });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}

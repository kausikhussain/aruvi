"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { CommerceProviderMode } from "@/content/merchant";
import { formatINR } from "@/lib/pricing";
import type { AuthoritativeQuote } from "@/lib/server/quoteEngine";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";

const INDIAN_STATES = [
  "Tamil Nadu",
  "Karnataka",
  "Kerala",
  "Telangana",
  "Andhra Pradesh",
  "Maharashtra",
  "Delhi",
  "West Bengal",
  "Gujarat",
  "Rajasthan",
  "Uttar Pradesh",
  "Other State / UT",
] as const;

interface OrderSession {
  readonly orderId: string;
  readonly orderNumber: string;
  readonly accessToken: string;
  readonly provider: "test-adapter" | "razorpay";
  readonly providerOrderId: string;
  readonly paymentId?: string;
  readonly status: "pending" | "paid" | "failed" | "cancelled";
  readonly stockDecremented: boolean;
  readonly confirmationEmailStatus: string;
  readonly quote: AuthoritativeQuote;
  readonly history: readonly {
    readonly at: string;
    readonly event: string;
    readonly status: string;
    readonly note: string;
  }[];
}

export function CheckoutClient({
  commerceMode = "unconfigured",
  whatsappNumber = "",
}: {
  commerceMode?: CommerceProviderMode;
  whatsappNumber?: string;
}) {
  const hydrated = useAtelierHydrated();
  const bag = useAtelierStore((s) => s.bag);
  const clearBag = useAtelierStore((s) => s.clearBag);
  const removeFromBag = useAtelierStore((s) => s.removeFromBag);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState<string>("");
  const [pinCode, setPinCode] = useState("");
  const [shippingMethod, setShippingMethod] = useState<"standard" | "express">("standard");

  const paymentConfigured = commerceMode === "razorpay" || commerceMode === "test-adapter";

  const [quote, setQuote] = useState<AuthoritativeQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  const [session, setSession] = useState<OrderSession | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [webhookReport, setWebhookReport] = useState<string | null>(null);

  // Compute an idempotency key per cart revision so accidental double-submits reuse same session
  const idempotencyKey = useMemo(() => {
    const sig = bag.map((i) => `${i.productId}:${i.quantity}:${i.size ?? ""}`).join("|");
    let hash = 0;
    for (let i = 0; i < sig.length; i++) {
      hash = (hash * 31 + sig.charCodeAt(i)) | 0;
    }
    return `chk_${Math.abs(hash)}_${pinCode}_${shippingMethod}`;
  }, [bag, pinCode, shippingMethod]);

  // Fetch authoritative server quote whenever bag or PIN changes (no sync setState in effect body)
  useEffect(() => {
    if (!hydrated || bag.length === 0) return;

    let cancelled = false;
    const controller = new AbortController();

    Promise.resolve().then(() => {
      if (cancelled) return;
      setQuoteLoading(true);
      setQuoteError(null);
      return fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          pinCode,
          shippingMethod,
          items: bag.map((item) => ({
            uid: item.uid,
            productId: item.productId,
            quantity: item.quantity,
            size: item.size,
            sectionSource: item.sectionSource,
            bundleGroupId: item.bundleGroupId,
            bundleLabel: item.bundleLabel,
            bundleRequiredCount: item.bundleRequiredCount,
          })),
        }),
      });
    })
      .then(async (res) => {
        if (!res || cancelled) return;
        const data = (await res.json()) as { quote?: AuthoritativeQuote; error?: string };
        if (cancelled) return;
        if (!res.ok || !data.quote) {
          setQuoteError(data.error ?? "Unable to price bag items.");
          setQuote(null);
        } else {
          setQuote(data.quote);
          setQuoteError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setQuoteError("Could not reach server quote service.");
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [hydrated, bag, pinCode, shippingMethod]);

  const activeQuote = hydrated && bag.length > 0 ? quote : null;

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bag.length === 0 || actionBusy) return;
    setCheckoutError(null);
    setWebhookReport(null);
    setActionBusy(true);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          shippingMethod,
          expectedGrandTotalPaise: activeQuote?.grandTotalPaise,
          customer: {
            fullName,
            email,
            phone,
            addressLine1,
            addressLine2,
            city,
            state: stateName,
            pinCode,
          },
          items: bag.map((item) => ({
            uid: item.uid,
            productId: item.productId,
            quantity: item.quantity,
            size: item.size,
            sectionSource: item.sectionSource,
            bundleGroupId: item.bundleGroupId,
            bundleLabel: item.bundleLabel,
            bundleRequiredCount: item.bundleRequiredCount,
          })),
        }),
      });
      const data = (await res.json()) as Partial<OrderSession> & { error?: string };
      if (!res.ok || !data.orderId) {
        setCheckoutError(data.error ?? "Unable to open payment session.");
      } else {
        setSession({
          orderId: data.orderId,
          orderNumber: data.orderNumber!,
          accessToken: data.accessToken!,
          provider: data.provider!,
          providerOrderId: data.providerOrderId!,
          status: data.status!,
          stockDecremented: false,
          confirmationEmailStatus: "not_sent",
          quote: data.quote!,
          history: [
            {
              at: new Date().toISOString(),
              event: "order.created",
              status: "pending",
              note: `Pending payment session via ${data.provider}.`,
            },
          ],
        });
      }
    } catch {
      setCheckoutError("Network failure contacting checkout service.");
    } finally {
      setActionBusy(false);
    }
  };

  const runSessionAction = async (
    action: "test_capture" | "simulate_failure" | "cancel" | "retry"
  ) => {
    if (!session || actionBusy) return;
    setActionBusy(true);
    setCheckoutError(null);
    setWebhookReport(null);

    try {
      const res = await fetch("/api/checkout", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          orderId: session.orderId,
          accessToken: session.accessToken,
        }),
      });
      const data = (await res.json()) as {
        verified?: boolean;
        error?: string;
        order?: {
          id: string;
          orderNumber: string;
          provider: "test-adapter" | "razorpay";
          providerOrderId: string;
          paymentId?: string;
          status: "pending" | "paid" | "failed" | "cancelled";
          stockDecremented: boolean;
          confirmationEmailStatus: string;
          quote: AuthoritativeQuote;
          history: OrderSession["history"];
        };
      };

      if (!res.ok || !data.order) {
        setCheckoutError(data.error ?? "Could not update payment status.");
      } else {
        setSession((prev) =>
          prev
            ? {
                ...prev,
                providerOrderId: data.order!.providerOrderId,
                paymentId: data.order!.paymentId,
                status: data.order!.status,
                stockDecremented: data.order!.stockDecremented,
                confirmationEmailStatus: data.order!.confirmationEmailStatus,
                history: data.order!.history,
              }
            : null
        );
        // Only clear bag when server verifies order paid!
        if (data.order.status === "paid" && data.verified) {
          clearBag();
        }
      }
    } catch {
      setCheckoutError("Network error while communicating with payment gateway adapter.");
    } finally {
      setActionBusy(false);
    }
  };

  const triggerDuplicateWebhookTest = async () => {
    if (!session || actionBusy) return;
    setActionBusy(true);
    setWebhookReport(null);

    try {
      const res = await fetch("/api/checkout/test-webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: session.orderId,
          accessToken: session.accessToken,
          event: "payment.captured",
          repeatCount: 2,
        }),
      });
      const data = (await res.json()) as {
        eventId?: string;
        deliveries?: { body?: { duplicateIgnored?: boolean; orderStatus?: string; stockDecremented?: boolean } }[];
        order?: {
          status: OrderSession["status"];
          stockDecremented: boolean;
          confirmationEmailStatus: string;
          history: OrderSession["history"];
        };
        error?: string;
      };
      if (!res.ok || !data.deliveries) {
        setWebhookReport(data.error ?? "Webhook replay error.");
      } else {
        const d0 = data.deliveries[0]?.body;
        const d1 = data.deliveries[1]?.body;
        setWebhookReport(
          `Event ${data.eventId}: Delivery #1 duplicate=${Boolean(d0?.duplicateIgnored)} · Delivery #2 duplicate=${Boolean(d1?.duplicateIgnored)} · Stock decremented once=${Boolean(data.order?.stockDecremented)}`
        );
        if (data.order) {
          setSession((prev) =>
            prev
              ? {
                  ...prev,
                  status: data.order!.status,
                  stockDecremented: data.order!.stockDecremented,
                  confirmationEmailStatus: data.order!.confirmationEmailStatus,
                  history: data.order!.history,
                }
              : null
          );
          if (data.order.status === "paid") {
            clearBag();
          }
        }
      }
    } catch {
      setWebhookReport("Webhook replay request failed.");
    } finally {
      setActionBusy(false);
    }
  };

  if (!hydrated) {
    return <p className="text-sm text-[#6f685f]">Preparing bag state...</p>;
  }

  // Confirmed Paid Receipt State
  if (session && session.status === "paid") {
    return (
      <div
        data-testid="checkout-paid-receipt"
        className="mx-auto max-w-3xl rounded-3xl border border-[#b8862f]/40 bg-white p-6 md:p-8 shadow-sm space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#15110d]/10 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#216e34]">
              Verified Demo Payment · No real charge
            </span>
            <h2 className="mt-1 text-2xl font-extrabold text-[#15110d]">
              Order {session.orderNumber} Confirmed
            </h2>
          </div>
          <span className="rounded-full bg-[#e8f5ec] px-3.5 py-1 text-xs font-bold text-[#216e34]">
            Status: PAID
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[#6f685f]">
          <div className="rounded-2xl bg-[#faf8f4] p-4 space-y-1">
            <p className="font-bold text-[#15110d]">Session &amp; Security</p>
            <p>Provider: {session.provider}</p>
            <p>Provider Order: {session.providerOrderId}</p>
            {session.paymentId && <p>Payment ID: {session.paymentId}</p>}
            <p>Stock Reserved: {session.stockDecremented ? "Yes (single decrement)" : "No"}</p>
            <p>Confirmation Email Adapter: {session.confirmationEmailStatus}</p>
          </div>
          <div className="rounded-2xl bg-[#faf8f4] p-4 space-y-1">
            <p className="font-bold text-[#15110d]">Delivering To</p>
            <p>{fullName}</p>
            <p>{addressLine1}{addressLine2 ? `, ${addressLine2}` : ""}</p>
            <p>{city}, {stateName} — {pinCode}</p>
            <p className="pt-1 font-bold text-[#8e1b2c]">
              Total Paid: {formatINR(session.quote.grandTotalPaise)}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6f685f]">
            Idempotent Audit Trail
          </p>
          <ul className="space-y-1.5 text-xs text-[#6f685f]">
            {session.history.map((h, i) => (
              <li key={i} className="rounded-xl bg-[#faf8f4] px-3 py-2">
                <strong className="text-[#15110d]">{h.event}</strong> — {h.note}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#15110d]/10">
          <Link
            href={`/orders/${encodeURIComponent(session.orderId)}?token=${encodeURIComponent(session.accessToken)}`}
            data-testid="checkout-track-order-link"
            className="pill-btn pill-btn--kumkum text-xs"
          >
            <span>Track &amp; Manage Order</span>
            <span className="pill-btn__circle">→</span>
          </Link>
          {commerceMode === "test-adapter" && (
            <button
              type="button"
              onClick={triggerDuplicateWebhookTest}
              disabled={actionBusy}
              data-testid="checkout-duplicate-webhook-btn"
              className="pill-btn pill-btn--paper text-xs"
            >
              <span>Test Duplicate Webhook Delivery (2x)</span>
            </button>
          )}
          <Link href="/catalogue" className="pill-btn pill-btn--paper text-xs">
            <span>Browse All Sarees</span>
          </Link>
        </div>

        {webhookReport && (
          <p
            data-testid="checkout-webhook-report"
            role="status"
            className="rounded-2xl border border-[#b8862f]/40 bg-[#faf8f4] p-3 text-xs text-[#15110d]"
          >
            {webhookReport}
          </p>
        )}
      </div>
    );
  }

  if (bag.length === 0) {
    return (
      <div
        data-testid="checkout-empty-state"
        className="mx-auto max-w-2xl rounded-3xl border border-[#15110d]/10 bg-white p-8 text-center space-y-4"
      >
        <p className="text-lg font-bold text-[#15110d]">Your shopping bag is currently empty.</p>
        <p className="text-sm text-[#6f685f]">
          Select a saree or look bundle from the showroom first to test guest checkout and quote math.
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/" className="pill-btn pill-btn--kumkum text-xs">
            <span>Return to Atelier</span>
            <span className="pill-btn__circle">→</span>
          </Link>
          <Link href="/catalogue" className="pill-btn pill-btn--paper text-xs">
            <span>Open Direct Catalogue</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Guest Form + Active Pending / Failed Payment Session */}
      <div className="lg:col-span-7 space-y-6">
        {!paymentConfigured ? (
          <div
            role="status"
            data-testid="checkout-unconfigured-notice"
            className="rounded-2xl border border-[#8e1b2c]/30 bg-[#8e1b2c]/6 px-4 py-3.5 text-xs text-[#5d1320] space-y-1.5"
          >
            <p className="font-bold">
              Payment integration not configured ({commerceMode}).
            </p>
            <p>
              Server quote verification is active, while order submission and payment actions remain intentionally disabled until valid payment provider credentials (<code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code>) or WhatsApp business enquiry settings are supplied.
            </p>
            {commerceMode === "enquiry" && whatsappNumber && (
              <p className="font-semibold">
                WhatsApp enquiry destination is active from your Bag drawer.
              </p>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#b8862f]/40 bg-[#faf8f4] px-4 py-3 text-xs text-[#5d1320]">
            <strong>
              {commerceMode === "razorpay"
                ? "Verified Razorpay Checkout Mode"
                : "Test Payment Adapter Mode (Non-Production / Harness Only)"}
              :
            </strong>{" "}
            {commerceMode === "razorpay"
              ? "Server quote and HMAC signature verification are enabled."
              : "Isolated verification harness active. No real money is charged."}
          </div>
        )}

        {session ? (
          <div
            data-testid="checkout-payment-session"
            className="rounded-3xl border border-[#b8862f]/50 bg-white p-6 space-y-4 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#b8862f]">
                  Payment Gateway Session
                </p>
                <h2 className="text-xl font-extrabold text-[#15110d]">
                  Order {session.orderNumber} · {formatINR(session.quote.grandTotalPaise)}
                </h2>
              </div>
              <span
                data-testid="checkout-session-status"
                className="rounded-full px-3 py-1 text-xs font-bold uppercase"
                style={{
                  background:
                    session.status === "failed" || session.status === "cancelled"
                      ? "#fdeaea"
                      : "#fff6e1",
                  color:
                    session.status === "failed" || session.status === "cancelled"
                      ? "#8e1b2c"
                      : "#8a5a12",
                }}
              >
                {session.status}
              </span>
            </div>

            <p className="text-xs text-[#6f685f]">
              Provider Order: <code>{session.providerOrderId}</code>
            </p>

            {(session.status === "failed" || session.status === "cancelled") && (
              <div
                role="alert"
                data-testid="checkout-retry-banner"
                className="rounded-2xl border border-[#8e1b2c]/30 bg-[#8e1b2c]/6 p-4 text-xs text-[#5d1320] space-y-1"
              >
                <p className="font-bold">
                  {session.status === "failed"
                    ? "Payment authorization failed — your shopping bag items remain safely intact."
                    : "Payment session was cancelled — your shopping bag items remain safely intact."}
                </p>
                <p>No stock was decremented and no payment was captured.</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {session.status === "pending" ? (
                <>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => runSessionAction("test_capture")}
                    data-testid="checkout-pay-success-btn"
                    className="pill-btn pill-btn--kumkum text-xs"
                  >
                    <span>Authorize Test Payment (Verify)</span>
                    <span className="pill-btn__circle">✓</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => runSessionAction("simulate_failure")}
                    data-testid="checkout-pay-fail-btn"
                    className="pill-btn pill-btn--paper text-xs"
                  >
                    <span>Simulate Failure</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => runSessionAction("cancel")}
                    data-testid="checkout-pay-cancel-btn"
                    className="pill-btn pill-btn--paper text-xs"
                  >
                    <span>Cancel Window</span>
                  </button>
                  {commerceMode === "test-adapter" && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={triggerDuplicateWebhookTest}
                      data-testid="checkout-duplicate-webhook-btn"
                      className="rounded-full border border-[#15110d]/20 px-4 py-2 text-xs font-semibold text-[#15110d] cursor-pointer"
                    >
                      Webhook Capture + Duplicate Replay (2x)
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => runSessionAction("retry")}
                  data-testid="checkout-retry-btn"
                  className="pill-btn pill-btn--kumkum text-xs"
                >
                  <span>Retry Payment</span>
                  <span className="pill-btn__circle">↻</span>
                </button>
              )}
            </div>

            {webhookReport && (
              <p
                data-testid="checkout-webhook-report"
                role="status"
                className="rounded-2xl border border-[#b8862f]/40 bg-[#faf8f4] p-3 text-xs text-[#15110d]"
              >
                {webhookReport}
              </p>
            )}

            <div className="pt-2 border-t border-[#15110d]/10 space-y-1 text-[11px] text-[#6f685f]">
              {session.history.map((h, i) => (
                <p key={i}>
                  <strong className="text-[#15110d]">{h.event}</strong>: {h.note}
                </p>
              ))}
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleCreateOrder}
            className="rounded-3xl bg-white p-6 border border-[#15110d]/10 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-extrabold text-[#15110d]">Guest Contact &amp; Address</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="chk-name">
                  Full Name
                </label>
                <input
                  id="chk-name"
                  required
                  placeholder="Full recipient name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="chk-phone">
                  Indian Mobile (10 digits)
                </label>
                <input
                  id="chk-phone"
                  required
                  placeholder="10-digit Indian mobile"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="chk-email">
                Email Address (for order notifications when configured)
              </label>
              <input
                id="chk-email"
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="chk-addr1">
                Address Line 1
              </label>
              <input
                id="chk-addr1"
                required
                placeholder="House no., street, locality"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="chk-addr2">
                Apartment / Landmark (optional)
              </label>
              <input
                id="chk-addr2"
                placeholder="Landmark or suite"
                value={addressLine2}
                onChange={(e) => setAddressLine2(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="chk-city">
                  City
                </label>
                <input
                  id="chk-city"
                  required
                  placeholder="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="chk-state">
                  State
                </label>
                <select
                  id="chk-state"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm bg-white"
                >
                  <option value="" disabled>
                    Select state
                  </option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="chk-pin">
                  PIN Code (6 digits)
                </label>
                <input
                  id="chk-pin"
                  required
                  maxLength={6}
                  placeholder="6-digit PIN"
                  inputMode="numeric"
                  data-testid="checkout-pin-input"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ""))}
                  className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div>
                <label className="block font-semibold text-[#6f685f] mb-1" htmlFor="chk-shipping-tier">
                  Shipping Method
                </label>
                <select
                  id="chk-shipping-tier"
                  value={shippingMethod}
                  onChange={(e) => setShippingMethod(e.target.value as "standard" | "express")}
                  className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm bg-white"
                >
                  <option value="standard">Standard Insured Courier</option>
                  <option value="express">Express Insured Courier</option>
                </select>
              </div>
              {activeQuote?.serviceRegionName && (
                <div className="rounded-xl bg-[#faf8f4] border border-[#15110d]/10 px-3 py-2 flex flex-col justify-center">
                  <span className="font-semibold text-[#15110d]">{activeQuote.serviceRegionName}</span>
                  {activeQuote.deliveryEtaLabel && (
                    <span className="text-[#6f685f]">{activeQuote.deliveryEtaLabel}</span>
                  )}
                </div>
              )}
            </div>

            {checkoutError && (
              <p role="alert" className="text-xs font-semibold text-[#8e1b2c]">
                {checkoutError}
              </p>
            )}

            <button
              type="submit"
              disabled={!paymentConfigured || actionBusy || quoteLoading || !activeQuote}
              data-testid="checkout-create-order-btn"
              className="pill-btn pill-btn--kumkum w-full justify-between"
            >
              <span>
                {!paymentConfigured
                  ? "Payment gateway not configured"
                  : actionBusy
                  ? "Opening payment session..."
                  : "Open Payment Session"}
              </span>
              <span className="pill-btn__circle">→</span>
            </button>
          </form>
        )}
      </div>

      {/* Right: Authoritative Server Quote Summary */}
      <aside className="lg:col-span-5 rounded-3xl bg-white p-6 border border-[#15110d]/10 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#15110d]">Authoritative Order Quote</h2>
          <span className="text-xs text-[#6f685f]">INR · Inclusive taxes</span>
        </div>

        <ul className="divide-y divide-[#15110d]/10 text-xs">
          {bag.map((item) => (
            <li key={item.uid} className="flex items-start justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="font-bold text-[#15110d]">{item.name}</p>
                <p className="text-[#6f685f]">
                  Qty {item.quantity}{item.size ? ` · Size ${item.size}` : ""}
                  {item.bundleLabel ? ` · ${item.bundleLabel}` : ""}
                </p>
              </div>
              <div className="text-right shrink-0 flex items-center gap-2">
                <span className="font-semibold text-[#15110d]">
                  {formatINR(item.unitPricePaise * item.quantity)}
                </span>
                {!session && (
                  <button
                    type="button"
                    onClick={() => removeFromBag(item.uid)}
                    className="text-[11px] text-[#8e1b2c] hover:underline cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>

        {quoteError && (
          <p role="alert" className="text-xs font-semibold text-[#8e1b2c]">
            {quoteError}
          </p>
        )}

        {activeQuote && (
          <div className="space-y-2 border-t border-[#15110d]/10 pt-3 text-xs">
            <div className="flex justify-between text-[#6f685f]">
              <span>Subtotal</span>
              <span>{formatINR(activeQuote.subtotalPaise)}</span>
            </div>
            {activeQuote.discountPaise > 0 && (
              <div className="flex justify-between font-semibold text-[#8e1b2c]">
                <span>Complete Bundle Savings (10%)</span>
                <span>−{formatINR(activeQuote.discountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#6f685f]">
              <span>Insured Courier ({activeQuote.shippingMethod}, PIN {pinCode || "—"})</span>
              <span>{activeQuote.shippingPaise === 0 ? "Complimentary" : formatINR(activeQuote.shippingPaise)}</span>
            </div>
            <div className="flex justify-between text-[#6f685f]">
              <span>Included GST (5%)</span>
              <span>{formatINR(activeQuote.includedGstPaise)}</span>
            </div>
            <div className="flex justify-between border-t border-[#15110d]/12 pt-2 text-base font-extrabold text-[#15110d]">
              <span>Grand Total</span>
              <span data-testid="checkout-grand-total">{formatINR(activeQuote.grandTotalPaise)}</span>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

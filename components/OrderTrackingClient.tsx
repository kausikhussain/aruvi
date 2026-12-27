"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatINR } from "@/lib/pricing";

interface ReturnRequestItem {
  readonly productId: string;
  readonly size?: string;
  readonly quantity: number;
}

interface ReturnRequestView {
  readonly id: string;
  readonly rmaNumber: string;
  readonly resolutionType: "return_refund" | "exchange";
  readonly reason: string;
  readonly items: readonly ReturnRequestItem[];
  readonly requestedRefundPaise: number;
  readonly approvedRefundPaise: number;
  readonly status: "requested" | "approved" | "rejected" | "refunded";
  readonly merchantNote: string;
  readonly restocked: boolean;
  readonly createdAt: string;
}

interface TrackedOrderView {
  readonly id: string;
  readonly orderNumber: string;
  readonly provider: string;
  readonly providerOrderId: string;
  readonly paymentId?: string;
  readonly status: "pending" | "paid" | "failed" | "cancelled";
  readonly fulfilmentStatus: "unfulfilled" | "packed" | "shipped" | "delivered" | "cancelled";
  readonly carrierName?: string;
  readonly trackingNumber?: string;
  readonly shippingMethod: string;
  readonly taxPaise: number;
  readonly shippedAt?: string;
  readonly deliveredAt?: string;
  readonly cancelledAt?: string;
  readonly customer: {
    readonly fullName: string;
    readonly city: string;
    readonly state: string;
    readonly pinCode: string;
  };
  readonly quote: {
    readonly items: readonly {
      readonly uid: string;
      readonly productId: string;
      readonly name: string;
      readonly size?: string;
      readonly quantity: number;
      readonly unitPricePaise: number;
      readonly discountPaise: number;
      readonly lineTotalPaise: number;
    }[];
    readonly subtotalPaise: number;
    readonly discountPaise: number;
    readonly shippingPaise: number;
    readonly grandTotalPaise: number;
  };
  readonly history: readonly {
    readonly at: string;
    readonly event: string;
    readonly status: string;
    readonly note: string;
  }[];
  readonly returns: readonly ReturnRequestView[];
}

export function OrderTrackingClient({
  orderId,
  token,
}: {
  orderId: string;
  token: string;
}) {
  const [order, setOrder] = useState<TrackedOrderView | null>(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState<string | null>(
    token ? null : "Access token required to view protected order records."
  );

  const [actionBusy, setActionBusy] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [returnResolution, setReturnResolution] = useState<"return_refund" | "exchange">("return_refund");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const fetchOrder = useCallback(async () => {
    if (!token) {
      setError("Access token required to view protected order records.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderId)}?token=${encodeURIComponent(token)}`
      );
      const data = (await res.json()) as { order?: TrackedOrderView; error?: string };
      if (!res.ok || !data.order) {
        setError(data.error || "Unable to verify order access.");
        setOrder(null);
      } else {
        setOrder(data.order);
        const firstId = data.order.quote.items[0]?.productId ?? "";
        if (firstId) {
          setSelectedProductId((prev) => prev || firstId);
        }
      }
    } catch {
      setError("Could not load order status.");
    } finally {
      setLoading(false);
    }
  }, [orderId, token]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void fetchOrder();
    });
    return () => {
      cancelled = true;
    };
  }, [fetchOrder, token]);

  const handleCancelOrder = async () => {
    if (!order || actionBusy) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          reason: cancelReason.trim() || "Customer requested cancellation prior to dispatch.",
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionMessage(data.error || "Cancellation declined.");
      } else {
        setActionMessage("Order cancelled cleanly.");
        await fetchOrder();
      }
    } catch {
      setActionMessage("Network error cancelling order.");
    } finally {
      setActionBusy(false);
    }
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || actionBusy) return;
    const item = order.quote.items.find((i) => i.productId === selectedProductId) ?? order.quote.items[0];
    if (!item) return;

    setActionBusy(true);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          resolutionType: returnResolution,
          reason: returnReason.trim(),
          items: [
            {
              productId: item.productId,
              size: item.size,
              quantity: item.quantity,
            },
          ],
        }),
      });
      const data = (await res.json()) as { error?: string; returnRequest?: ReturnRequestView };
      if (!res.ok || !data.returnRequest) {
        setActionMessage(data.error || "Could not lodge return request.");
      } else {
        setActionMessage(`Return ${data.returnRequest.rmaNumber} registered cleanly.`);
        setReturnReason("");
        await fetchOrder();
      }
    } catch {
      setActionMessage("Network error submitting return request.");
    } finally {
      setActionBusy(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-[#6f685f]">Loading order record...</p>;
  }

  if (error || !order) {
    return (
      <div
        data-testid="order-tracking-error"
        className="rounded-3xl border border-[#8e1b2c]/25 bg-white p-8 space-y-4 max-w-xl"
      >
        <p className="text-sm font-bold text-[#8e1b2c]">{error || "Order unavailable."}</p>
        <Link href="/orders" className="pill-btn pill-btn--kumkum text-xs">
          <span>Lookup Another Order</span>
          <span className="pill-btn__circle">→</span>
        </Link>
      </div>
    );
  }

  const canCancel =
    order.status !== "cancelled" &&
    (order.fulfilmentStatus === "unfulfilled" || order.fulfilmentStatus === "packed");
  const canReturn =
    order.status === "paid" &&
    order.fulfilmentStatus === "delivered" &&
    order.returns.every((r) => r.status === "rejected");

  return (
    <div className="space-y-6" data-testid="order-tracking-view">
      <div className="rounded-3xl border border-[#b8862f]/35 bg-white p-6 md:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#15110d]/10 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#b8862f]">
              Durable Order Record
            </p>
            <h2 className="text-2xl font-extrabold text-[#15110d]">
              {order.orderNumber}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase">
            <span
              data-testid="tracked-payment-status"
              className="rounded-full bg-[#faf8f4] border border-[#15110d]/15 px-3.5 py-1 text-[#15110d]"
            >
              Payment: {order.status}
            </span>
            <span
              data-testid="tracked-fulfilment-status"
              className="rounded-full bg-[#fff6e1] border border-[#b8862f]/40 px-3.5 py-1 text-[#8a5a12]"
            >
              Fulfilment: {order.fulfilmentStatus}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-[#6f685f]">
          <div className="rounded-2xl bg-[#faf8f4] p-4 space-y-1">
            <p className="font-bold text-[#15110d]">Recipient Destination</p>
            <p>{order.customer.fullName}</p>
            <p>
              {order.customer.city}, {order.customer.state} — {order.customer.pinCode}
            </p>
            <p>Shipping tier: {order.shippingMethod}</p>
          </div>

          <div className="rounded-2xl bg-[#faf8f4] p-4 space-y-1">
            <p className="font-bold text-[#15110d]">Dispatch &amp; Carrier</p>
            <p>Carrier: {order.carrierName || "Pending merchant dispatch"}</p>
            <p>
              Tracking #:{" "}
              <strong data-testid="tracked-carrier-number" className="text-[#15110d]">
                {order.trackingNumber || "Not assigned yet"}
              </strong>
            </p>
            {order.shippedAt && <p>Shipped: {new Date(order.shippedAt).toLocaleString("en-IN")}</p>}
            {order.deliveredAt && <p>Delivered: {new Date(order.deliveredAt).toLocaleString("en-IN")}</p>}
          </div>

          <div className="rounded-2xl bg-[#faf8f4] p-4 space-y-1">
            <p className="font-bold text-[#15110d]">Settlement Breakdown</p>
            <p>Subtotal: {formatINR(order.quote.subtotalPaise)}</p>
            {order.quote.discountPaise > 0 && (
              <p className="text-[#8e1b2c]">Bundle discount: −{formatINR(order.quote.discountPaise)}</p>
            )}
            <p>Shipping: {order.quote.shippingPaise === 0 ? "Complimentary" : formatINR(order.quote.shippingPaise)}</p>
            <p className="text-[#15110d] font-extrabold pt-1">
              Total: {formatINR(order.quote.grandTotalPaise)}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6f685f]">Items</p>
          <ul className="divide-y divide-[#15110d]/10 text-xs">
            {order.quote.items.map((item) => (
              <li key={item.uid} className="flex items-center justify-between py-2.5">
                <span>
                  <strong className="text-[#15110d]">{item.name}</strong>
                  {item.size ? ` · Size ${item.size}` : ""} × {item.quantity}
                </span>
                <span className="font-bold text-[#15110d]">{formatINR(item.lineTotalPaise)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {actionMessage && (
        <p
          role="status"
          data-testid="order-tracking-action-message"
          className="rounded-2xl border border-[#b8862f]/40 bg-[#faf8f4] px-4 py-3 text-xs font-semibold text-[#15110d]"
        >
          {actionMessage}
        </p>
      )}

      {canCancel && (
        <div className="rounded-3xl border border-[#15110d]/10 bg-white p-6 space-y-3">
          <h3 className="text-sm font-extrabold text-[#15110d]">Pre-Dispatch Cancellation</h3>
          <p className="text-xs text-[#6f685f]">
            Cancel before dispatch to release reserved/allocated inventory immediately.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Optional reason for cancellation"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="flex-1 min-w-[200px] h-10 rounded-xl border border-[#15110d]/20 px-3 text-xs"
            />
            <button
              type="button"
              disabled={actionBusy}
              onClick={handleCancelOrder}
              data-testid="order-cancel-btn"
              className="pill-btn pill-btn--paper text-xs"
            >
              <span>Cancel Order</span>
            </button>
          </div>
        </div>
      )}

      {canReturn && (
        <form
          onSubmit={handleReturnSubmit}
          data-testid="order-return-form"
          className="rounded-3xl border border-[#15110d]/10 bg-white p-6 space-y-4"
        >
          <h3 className="text-sm font-extrabold text-[#15110d]">Request Return or Exchange</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-[#6f685f] mb-1" htmlFor="ret-item">
                Delivered Item
              </label>
              <select
                id="ret-item"
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 bg-white"
              >
                {order.quote.items.map((item) => (
                  <option key={item.uid} value={item.productId}>
                    {item.name} ({formatINR(item.lineTotalPaise)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#6f685f] mb-1" htmlFor="ret-res">
                Resolution
              </label>
              <select
                id="ret-res"
                value={returnResolution}
                onChange={(e) =>
                  setReturnResolution(e.target.value as "return_refund" | "exchange")
                }
                className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 bg-white"
              >
                <option value="return_refund">Return &amp; Refund</option>
                <option value="exchange">Size / Drape Exchange</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="ret-reason">
              Reason
            </label>
            <textarea
              id="ret-reason"
              required
              minLength={5}
              rows={2}
              placeholder="Explain fit, drape finish, or delivery condition..."
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              data-testid="order-return-reason"
              className="w-full rounded-xl border border-[#15110d]/20 p-3 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={actionBusy}
            data-testid="order-return-submit-btn"
            className="pill-btn pill-btn--kumkum text-xs"
          >
            <span>Submit Return Request</span>
            <span className="pill-btn__circle">→</span>
          </button>
        </form>
      )}

      {order.returns.length > 0 && (
        <div className="rounded-3xl border border-[#15110d]/10 bg-white p-6 space-y-3">
          <h3 className="text-sm font-extrabold text-[#15110d]">Return &amp; Refund History</h3>
          <ul className="space-y-2 text-xs">
            {order.returns.map((r) => (
              <li
                key={r.id}
                data-testid={`return-record-${r.rmaNumber}`}
                className="rounded-2xl bg-[#faf8f4] p-4 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <p className="font-bold text-[#15110d]">
                    {r.rmaNumber} · {r.resolutionType.replace("_", " ")}
                  </p>
                  <p className="text-[#6f685f]">{r.reason}</p>
                  {r.merchantNote && <p className="text-[#5d1320] mt-1">Merchant note: {r.merchantNote}</p>}
                </div>
                <div className="text-right">
                  <span className="rounded-full border border-[#b8862f]/40 bg-white px-3 py-1 font-bold uppercase text-[#8a5a12]">
                    {r.status}
                  </span>
                  <p className="mt-1 font-semibold text-[#15110d]">
                    Requested: {formatINR(r.requestedRefundPaise)}
                    {r.approvedRefundPaise > 0 ? ` · Approved: ${formatINR(r.approvedRefundPaise)}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-3xl border border-[#15110d]/10 bg-white p-6 space-y-2">
        <h3 className="text-sm font-extrabold text-[#15110d]">Timeline</h3>
        <ul className="space-y-1.5 text-xs text-[#6f685f]">
          {order.history.map((h, i) => (
            <li key={i} className="rounded-xl bg-[#faf8f4] px-3 py-2">
              <strong className="text-[#15110d]">{h.event}</strong> — {h.note}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { SubpageLayout } from "@/components/SubpageLayout";

export default function OrdersLookupPage() {
  const router = useRouter();
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, email }),
      });
      const data = (await res.json()) as { trackingPath?: string; error?: string };
      if (!res.ok || !data.trackingPath) {
        setError(data.error || "Order lookup failed.");
      } else {
        router.push(data.trackingPath);
      }
    } catch {
      setError("Network error while looking up order.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SubpageLayout eyebrow="Support" title="Find Your Order">
      <form
        onSubmit={handleSubmit}
        data-testid="order-lookup-form"
        className="max-w-md rounded-3xl border border-[#15110d]/10 bg-white p-6 md:p-8 space-y-4 shadow-sm"
      >
        <p className="text-xs leading-relaxed text-[#6f685f]">
          Enter your order number (for example <code>ARV-00001</code>) and the billing email used at checkout.
        </p>

        <div>
          <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="lookup-num">
            Order Number
          </label>
          <input
            id="lookup-num"
            required
            placeholder="ARV-00001"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            data-testid="order-lookup-number"
            className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#6f685f] mb-1" htmlFor="lookup-email">
            Billing Email
          </label>
          <input
            id="lookup-email"
            type="email"
            required
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            data-testid="order-lookup-email"
            className="w-full h-10 rounded-xl border border-[#15110d]/20 px-3 text-sm"
          />
        </div>

        {error && (
          <p role="alert" data-testid="order-lookup-error" className="text-xs font-semibold text-[#8e1b2c]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          data-testid="order-lookup-submit"
          className="pill-btn pill-btn--kumkum w-full justify-between"
        >
          <span>{busy ? "Looking up order..." : "View Order Status"}</span>
          <span className="pill-btn__circle">→</span>
        </button>
      </form>
    </SubpageLayout>
  );
}

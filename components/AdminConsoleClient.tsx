"use client";

import React, { useEffect, useState } from "react";
import { formatINR } from "@/lib/pricing";

interface AdminProductRow {
  id: string;
  slug: string;
  name: string;
  category_name: string;
  price_paise: number;
  publication_status: "published" | "unpublished";
  asset_rights_status: string;
  is_demo_fixture: number;
}

interface AdminVariantRow {
  id: string;
  product_id: string;
  sku: string;
  size_label: string;
  stock_qty: number;
}

interface AdminOrderRow {
  id: string;
  order_number: string;
  provider: string;
  status: string;
  fulfilment_status?: string;
  carrier_name?: string | null;
  tracking_number?: string | null;
  customer_name: string;
  customer_email: string;
  grand_total_paise: number;
  created_at: string;
}

interface AdminReturnRow {
  id: string;
  rma_number: string;
  order_id: string;
  order_number: string;
  customer_name: string;
  resolution_type: string;
  reason: string;
  requested_refund_paise: number;
  approved_refund_paise: number;
  status: "requested" | "approved" | "rejected" | "refunded";
  restocked: number;
  merchant_note: string;
}

interface AdminEnquiryRow {
  id: string;
  customer_name: string;
  contact_channel: string;
  message: string;
  status: string;
  created_at: string;
}

export function AdminConsoleClient({ configured }: { configured: boolean }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [variants, setVariants] = useState<AdminVariantRow[]>([]);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [returnsList, setReturnsList] = useState<AdminReturnRow[]>([]);
  const [enquiries, setEnquiries] = useState<AdminEnquiryRow[]>([]);
  const [carrierInputs, setCarrierInputs] = useState<Record<string, string>>({});
  const [trackingInputs, setTrackingInputs] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadData = async () => {
    const [pRes, oRes] = await Promise.all([
      fetch("/api/admin/products"),
      fetch("/api/admin/orders"),
    ]);
    if (pRes.ok) {
      const pJson = (await pRes.json()) as {
        products: AdminProductRow[];
        variants?: AdminVariantRow[];
      };
      setProducts(pJson.products || []);
      setVariants(pJson.variants || []);
    }
    if (oRes.ok) {
      const oJson = (await oRes.json()) as {
        orders: AdminOrderRow[];
        returns?: AdminReturnRow[];
        enquiries?: AdminEnquiryRow[];
      };
      setOrders(oJson.orders || []);
      setReturnsList(oJson.returns || []);
      setEnquiries(oJson.enquiries || []);
    }
  };

  useEffect(() => {
    if (!configured) return;
    fetch("/api/admin/auth")
      .then((r) => r.json())
      .then((d: { authenticated?: boolean }) => {
        if (d.authenticated) {
          setAuthenticated(true);
          void loadData();
        }
      })
      .catch(() => {});
  }, [configured]);

  if (!configured) {
    return (
      <div
        data-testid="admin-unconfigured-notice"
        className="rounded-3xl border border-[#15110d]/15 bg-white p-8 space-y-3"
      >
        <h2 className="text-xl font-extrabold text-[#15110d]">
          Admin Authentication Not Configured
        </h2>
        <p className="text-sm leading-relaxed text-[#6f685f]">
          Server-side admin routes fail closed until the required operator passcode and session signing secret are configured on the server. No fallback credentials exist.
        </p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setAuthError(null);
          const res = await fetch("/api/admin/auth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ passcode }),
          });
          if (!res.ok) {
            const err = (await res.json()) as { error?: string };
            setAuthError(err.error || "Sign in failed.");
            return;
          }
          setPasscode("");
          setAuthenticated(true);
          await loadData();
        }}
        data-testid="admin-signin-form"
        className="mx-auto max-w-md rounded-3xl border border-[#15110d]/12 bg-white p-8 space-y-4 shadow-sm"
      >
        <h2 className="text-xl font-extrabold text-[#15110d]">Atelier Operations Sign-In</h2>
        <div>
          <label htmlFor="admin-passcode" className="block text-xs font-semibold text-[#6f685f] mb-1">
            Server Passcode
          </label>
          <input
            id="admin-passcode"
            type="password"
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            data-testid="admin-passcode-input"
            className="w-full h-11 rounded-xl border border-[#15110d]/20 px-4 text-sm"
          />
        </div>
        {authError && (
          <p role="alert" className="text-xs font-semibold text-[#8e1b2c]">
            {authError}
          </p>
        )}
        <button
          type="submit"
          data-testid="admin-signin-btn"
          className="pill-btn pill-btn--kumkum w-full justify-between"
        >
          <span>Sign in</span>
          <span className="pill-btn__circle">→</span>
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-8" data-testid="admin-dashboard">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#6f685f]">
          Connected to SQLite repository · {products.length} DB products · {orders.length} orders ·{" "}
          {returnsList.length} returns · {enquiries.length} enquiries
        </p>
        <button
          type="button"
          onClick={async () => {
            await fetch("/api/admin/auth", { method: "DELETE" });
            setAuthenticated(false);
          }}
          className="pill-btn pill-btn--paper text-xs"
        >
          Sign out
        </button>
      </div>

      {statusMessage && (
        <p
          role="status"
          data-testid="admin-status-message"
          className="rounded-xl bg-[#faf8f4] border border-[#b8862f]/40 px-4 py-2 text-xs text-[#15110d]"
        >
          {statusMessage}
        </p>
      )}

      {/* Orders & Fulfilment */}
      <section className="rounded-3xl border border-[#15110d]/10 bg-white p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-[#15110d]">Orders &amp; Fulfilment</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-[#6f685f]">No orders recorded in database.</p>
        ) : (
          <ul className="space-y-3 text-xs">
            {orders.map((o) => {
              const carrier = carrierInputs[o.id] ?? o.carrier_name ?? "BlueDart Heritage";
              const tracking = trackingInputs[o.id] ?? o.tracking_number ?? `BD-${o.order_number}`;
              const updateFulfilment = async (
                nextStatus: "packed" | "shipped" | "delivered" | "cancelled"
              ) => {
                const res = await fetch(`/api/admin/orders/${encodeURIComponent(o.id)}`, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    fulfilmentStatus: nextStatus,
                    carrierName: nextStatus === "shipped" ? carrier : undefined,
                    trackingNumber: nextStatus === "shipped" ? tracking : undefined,
                  }),
                });
                const json = (await res.json()) as { error?: string };
                if (!res.ok) {
                  setStatusMessage(json.error || "Fulfilment update failed.");
                } else {
                  setStatusMessage(`Order ${o.order_number} marked ${nextStatus}.`);
                  await loadData();
                }
              };

              return (
                <li
                  key={o.id}
                  data-testid={`admin-order-${o.order_number}`}
                  className="rounded-2xl bg-[#faf8f4] p-4 space-y-2 border border-[#15110d]/8"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#15110d]">
                      {o.order_number} · {o.customer_name} ({o.customer_email})
                    </span>
                    <span className="font-semibold text-[#5d1320]">
                      {o.provider} · {o.status.toUpperCase()} ·{" "}
                      {(o.fulfilment_status ?? "unfulfilled").toUpperCase()} ·{" "}
                      {formatINR(o.grand_total_paise)}
                    </span>
                  </div>

                  {o.status === "paid" && o.fulfilment_status !== "cancelled" && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        aria-label={`Carrier for ${o.order_number}`}
                        value={carrier}
                        onChange={(e) =>
                          setCarrierInputs((prev) => ({ ...prev, [o.id]: e.target.value }))
                        }
                        placeholder="Carrier"
                        className="h-8 w-36 rounded-lg border border-[#15110d]/15 bg-white px-2.5 text-xs"
                      />
                      <input
                        type="text"
                        aria-label={`Tracking number for ${o.order_number}`}
                        value={tracking}
                        onChange={(e) =>
                          setTrackingInputs((prev) => ({ ...prev, [o.id]: e.target.value }))
                        }
                        placeholder="Tracking #"
                        className="h-8 w-40 rounded-lg border border-[#15110d]/15 bg-white px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => updateFulfilment("packed")}
                        data-testid={`admin-pack-${o.order_number}`}
                        className="rounded-full border border-[#15110d]/20 bg-white px-3 py-1 font-semibold cursor-pointer"
                      >
                        Mark Packed
                      </button>
                      <button
                        type="button"
                        onClick={() => updateFulfilment("shipped")}
                        data-testid={`admin-ship-${o.order_number}`}
                        className="rounded-full border border-[#b8862f] bg-white px-3 py-1 font-semibold text-[#8a5a12] cursor-pointer"
                      >
                        Ship with Tracking
                      </button>
                      <button
                        type="button"
                        onClick={() => updateFulfilment("delivered")}
                        data-testid={`admin-deliver-${o.order_number}`}
                        className="rounded-full bg-[#8e1b2c] px-3 py-1 font-semibold text-white cursor-pointer"
                      >
                        Mark Delivered
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Returns & Refunds */}
      <section className="rounded-3xl border border-[#15110d]/10 bg-white p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-[#15110d]">Returns, Exchanges &amp; Refunds</h2>
        {returnsList.length === 0 ? (
          <p className="text-sm text-[#6f685f]">No return or exchange requests yet.</p>
        ) : (
          <ul className="space-y-3 text-xs">
            {returnsList.map((r) => {
              const handleReturn = async (
                status: "approved" | "refunded" | "rejected",
                restock: boolean
              ) => {
                const res = await fetch("/api/admin/returns", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    id: r.id,
                    status,
                    approvedRefundPaise: r.requested_refund_paise,
                    merchantNote:
                      status === "refunded"
                        ? "Refund settled & item restocked upon inspection."
                        : status === "approved"
                        ? "Return pickup approved."
                        : "Outside return condition criteria.",
                    restock,
                  }),
                });
                if (res.ok) {
                  setStatusMessage(`Return ${r.rma_number} updated to ${status}.`);
                  await loadData();
                }
              };

              return (
                <li
                  key={r.id}
                  data-testid={`admin-return-${r.rma_number}`}
                  className="rounded-2xl bg-[#faf8f4] p-4 flex flex-wrap items-center justify-between gap-3 border border-[#15110d]/8"
                >
                  <div>
                    <p className="font-bold text-[#15110d]">
                      {r.rma_number} · Order {r.order_number} ({r.customer_name})
                    </p>
                    <p className="text-[#6f685f]">
                      {r.resolution_type} · {r.reason} · Requested {formatINR(r.requested_refund_paise)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#15110d]/15 bg-white px-2.5 py-1 font-bold uppercase">
                      {r.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleReturn("approved", false)}
                      data-testid={`admin-approve-return-${r.rma_number}`}
                      className="rounded-full border border-[#15110d]/20 bg-white px-3 py-1 font-semibold cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReturn("refunded", true)}
                      data-testid={`admin-refund-return-${r.rma_number}`}
                      className="rounded-full bg-[#8e1b2c] px-3 py-1 font-semibold text-white cursor-pointer"
                    >
                      Refund &amp; Restock
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Products & Variant Stock */}
      <section className="rounded-3xl border border-[#15110d]/10 bg-white p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-[#15110d]">Products &amp; Publication</h2>
        {products.length === 0 ? (
          <p className="text-sm text-[#6f685f]">
            No product rows seeded in SQLite yet. Run <code>npm run db:seed</code> in development only when needed.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#15110d]/10 text-[#6f685f]">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Rights Status</th>
                  <th className="py-2 pr-3">Price</th>
                  <th className="py-2 pr-3">Variants &amp; Stock</th>
                  <th className="py-2">Publication</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const prodVars = variants.filter((v) => v.product_id === p.id);
                  return (
                    <tr key={p.id} className="border-b border-[#15110d]/8">
                      <td className="py-2.5 pr-3 font-semibold text-[#15110d]">{p.name}</td>
                      <td className="py-2.5 pr-3 text-[#6f685f]">{p.category_name}</td>
                      <td className="py-2.5 pr-3 text-[#6f685f]">{p.asset_rights_status}</td>
                      <td className="py-2.5 pr-3 font-semibold">{formatINR(p.price_paise)}</td>
                      <td className="py-2.5 pr-3 text-[#6f685f]">
                        {prodVars.map((v) => `${v.size_label}: ${v.stock_qty}`).join(", ") || "—"}
                      </td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={async () => {
                            const next =
                              p.publication_status === "published" ? "unpublished" : "published";
                            const res = await fetch("/api/admin/products", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: p.id, publicationStatus: next }),
                            });
                            if (res.ok) {
                              setStatusMessage(`Updated ${p.name} to ${next}.`);
                              await loadData();
                            }
                          }}
                          className="rounded-full border border-[#15110d]/20 px-3 py-1 font-semibold cursor-pointer"
                        >
                          {p.publication_status}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Customer Enquiries */}
      <section className="rounded-3xl border border-[#15110d]/10 bg-white p-6 space-y-3">
        <h2 className="text-lg font-extrabold text-[#15110d]">Customer Enquiries</h2>
        {enquiries.length === 0 ? (
          <p className="text-sm text-[#6f685f]">No enquiries submitted yet.</p>
        ) : (
          <ul className="space-y-2 text-xs">
            {enquiries.map((e) => (
              <li key={e.id} className="rounded-xl bg-[#faf8f4] px-4 py-2.5">
                <strong className="text-[#15110d]">
                  {e.id} · {e.customer_name} ({e.contact_channel})
                </strong>
                <p className="text-[#6f685f] mt-0.5">{e.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

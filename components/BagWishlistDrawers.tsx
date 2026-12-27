"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { BRAND } from "@/config/brand";
import { MediaSlot } from "@/components/MediaSlot";
import { computeBagTotals, computeLineTotalPaise, formatINR } from "@/lib/pricing";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";

/**
 * Shared Bag & Wishlist side drawers connected to every section on the page.
 * Supports quantity controls, WhatsApp enquiry generation (when configured),
 * and explicit demo-store disclosure.
 */
export function BagWishlistDrawers() {
  const hydrated = useAtelierHydrated();
  const bag = useAtelierStore((s) => s.bag);
  const wishlist = useAtelierStore((s) => s.wishlist);
  const bagOpen = useAtelierStore((s) => s.bagOpen);
  const wishlistOpen = useAtelierStore((s) => s.wishlistOpen);
  const repricingNotice = useAtelierStore((s) => s.repricingNotice);
  const lastRemovedItem = useAtelierStore((s) => s.lastRemovedItem);
  const lastFeedback = useAtelierStore((s) => s.lastFeedback);
  const setBagOpen = useAtelierStore((s) => s.setBagOpen);
  const setWishlistOpen = useAtelierStore((s) => s.setWishlistOpen);
  const updateBagQuantity = useAtelierStore((s) => s.updateBagQuantity);
  const removeFromBag = useAtelierStore((s) => s.removeFromBag);
  const undoLastRemove = useAtelierStore((s) => s.undoLastRemove);
  const dismissRepricingNotice = useAtelierStore((s) => s.dismissRepricingNotice);
  const clearBag = useAtelierStore((s) => s.clearBag);
  const addToBag = useAtelierStore((s) => s.addToBag);
  const removeFromWishlist = useAtelierStore((s) => s.removeFromWishlist);
  const clearFeedback = useAtelierStore((s) => s.clearFeedback);

  // Dismiss Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBagOpen(false);
        setWishlistOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setBagOpen, setWishlistOpen]);

  // Auto-hide restrained feedback toast
  useEffect(() => {
    if (!lastFeedback) return;
    const t = window.setTimeout(clearFeedback, 2600);
    return () => window.clearTimeout(t);
  }, [lastFeedback, clearFeedback]);

  const safeBag = hydrated ? bag : [];
  const safeWishlist = hydrated ? wishlist : [];
  const totals = computeBagTotals(safeBag);

  const whatsappNumber = BRAND.commerce.whatsappNumber;
  const whatsappUrl =
    whatsappNumber && safeBag.length > 0
      ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
          [
            `Hello ${BRAND.name} Atelier,`,
            "I would like to enquire about these demo selections:",
            ...safeBag.map((item) => {
              const line = computeLineTotalPaise(item);
              const sizeNote = item.size ? ` (Blouse size ${item.size})` : "";
              return `• ${item.quantity} × ${item.name}${sizeNote} — ${formatINR(line.finalPaise)}`;
            }),
            `Total: ${formatINR(totals.finalPaise)}`,
          ].join("\n")
        )}`
      : null;

  return (
    <>
      {/* Restrained Confirmation Toast */}
      {lastFeedback && (
        <div
          role="status"
          aria-live="polite"
          data-testid="atelier-toast"
          className="fixed right-5 z-40 flex items-center gap-3 rounded-full border border-[#e2b65c]/60 bg-[#1c1512]/95 px-5 py-2.5 text-sm font-medium text-[#faf5ed] shadow-2xl"
          style={{ bottom: "calc(var(--ribbon-h) + 16px)" }}
        >
          <span className="inline-block h-2 w-2 rounded-full bg-[#e2b65c]" />
          <span>{lastFeedback.label}</span>
          <button
            type="button"
            onClick={() => setBagOpen(true)}
            className="text-xs font-semibold text-[#e2b65c] underline underline-offset-4 cursor-pointer"
          >
            View bag
          </button>
        </div>
      )}

      {/* Shopping Bag Drawer */}
      {bagOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
          <div
            className="fixed inset-0"
            onClick={() => setBagOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Shopping bag"
            data-testid="bag-drawer"
            className="relative z-10 flex h-full w-full max-w-md flex-col bg-white text-[#15110d] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#15110d]/10 px-6 py-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#b8862f]">
                  {BRAND.name} · Demo Bag
                </p>
                <h2 className="text-xl font-extrabold tracking-tight">
                  Your selection ({safeBag.reduce((s, i) => s + i.quantity, 0)})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBagOpen(false)}
                aria-label="Close bag"
                className="icon-circle-btn"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
              {repricingNotice && (
                <div
                  role="status"
                  data-testid="bag-repricing-notice"
                  className="flex items-start justify-between gap-2 rounded-2xl border border-[#8e1b2c]/30 bg-[#8e1b2c]/8 px-3.5 py-2.5 text-xs text-[#5d1320]"
                >
                  <span>{repricingNotice}</span>
                  <button
                    type="button"
                    onClick={dismissRepricingNotice}
                    className="shrink-0 font-bold underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {lastRemovedItem && (
                <div
                  data-testid="bag-undo-banner"
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[#b8862f]/40 bg-[#faf8f4] px-3.5 py-2 text-xs text-[#15110d]"
                >
                  <span className="truncate">Removed {lastRemovedItem.name}</span>
                  <button
                    type="button"
                    onClick={undoLastRemove}
                    data-testid="bag-undo-btn"
                    className="shrink-0 font-bold text-[#8e1b2c] underline underline-offset-2 cursor-pointer"
                  >
                    Undo
                  </button>
                </div>
              )}

              {safeBag.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12">
                  <p className="text-lg font-semibold text-[#15110d]">Your bag is empty.</p>
                  <p className="mt-2 max-w-xs text-sm text-[#6f685f]">
                    Add a weave from any section, style a full six-piece look, or weave your own on the loom.
                  </p>
                </div>
              ) : (
                <ul className="space-y-4">
                  {safeBag.map((item) => {
                    const line = computeLineTotalPaise(item);
                    return (
                      <li
                        key={item.uid}
                        className="flex gap-4 border-b border-[#15110d]/10 pb-4"
                      >
                        <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-[#faf8f4] p-1 flex items-center justify-center">
                          <MediaSlot
                            src={item.image}
                            alt={item.name}
                            skuLabel={item.productId}
                            fallbackLabel={item.name}
                            viewType="catalogue-card"
                            className="h-full w-full !p-1.5 text-[9px]"
                            imgClassName="h-full w-full object-contain"
                          />
                        </div>
                        <div className="flex flex-1 flex-col justify-between min-w-0">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                href={`/sarees/${item.slug}`}
                                onClick={() => setBagOpen(false)}
                                className="text-sm font-bold text-[#15110d] hover:text-[#8e1b2c]"
                              >
                                {item.name}
                              </Link>
                              <button
                                type="button"
                                onClick={() => removeFromBag(item.uid)}
                                aria-label={`Remove ${item.name}`}
                                data-testid={`bag-remove-${item.uid}`}
                                className="text-xs text-[#6f685f] hover:text-[#8e1b2c] px-1 cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                            <p className="mt-0.5 text-xs text-[#6f685f]">
                              {item.subtitle}
                              {item.size ? ` · Size ${item.size}` : ""}
                            </p>
                            {item.bundleLabel && (
                              <span
                                className="mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                style={{
                                  background: item.discountPercent ? "#faf1df" : "#f3f1ee",
                                  color: item.discountPercent ? "#8a5a12" : "#6f685f",
                                }}
                              >
                                {item.bundleLabel}
                                {item.discountPercent ? ` · ${item.discountPercent}% off` : " · Standard price"}
                              </span>
                            )}
                            {item.customWeave && (
                              <p className="mt-1 text-[11px] text-[#8e1b2c]">
                                {item.customWeave.borderName} · {item.customWeave.bodyName} ·{" "}
                                {item.customWeave.palluName}
                              </p>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            <div className="inline-flex items-center rounded-full border border-[#15110d]/15">
                              <button
                                type="button"
                                onClick={() => updateBagQuantity(item.uid, -1)}
                                aria-label={`Decrease quantity of ${item.name}`}
                                className="px-3 py-1 text-sm font-semibold hover:bg-[#faf8f4] rounded-l-full cursor-pointer"
                              >
                                −
                              </button>
                              <span className="px-2.5 text-xs font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateBagQuantity(item.uid, 1)}
                                aria-label={`Increase quantity of ${item.name}`}
                                className="px-3 py-1 text-sm font-semibold hover:bg-[#faf8f4] rounded-r-full cursor-pointer"
                              >
                                +
                              </button>
                            </div>

                            <div className="text-right">
                              {line.discountPaise > 0 && (
                                <span className="mr-1.5 text-xs text-[#6f685f] line-through">
                                  {formatINR(line.subtotalPaise)}
                                </span>
                              )}
                              <span className="text-sm font-bold text-[#15110d]">
                                {formatINR(line.finalPaise)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {safeBag.length > 0 && (
              <div className="border-t border-[#15110d]/10 bg-[#faf8f4] px-6 py-5 space-y-3">
                <div className="flex justify-between text-xs text-[#6f685f]">
                  <span>Subtotal</span>
                  <span>{formatINR(totals.subtotalPaise)}</span>
                </div>
                {totals.discountPaise > 0 && (
                  <div className="flex justify-between text-xs font-semibold text-[#8e1b2c]">
                    <span>Atelier bundle savings (10%)</span>
                    <span>−{formatINR(totals.discountPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold text-[#15110d]">
                  <span>Estimated total</span>
                  <span data-testid="bag-final-total">{formatINR(totals.finalPaise)}</span>
                </div>

                <p className="text-[11px] leading-relaxed text-[#6f685f]">
                  {BRAND.demoDisclosure}. No real payments or orders are processed here.
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    href="/checkout"
                    onClick={() => setBagOpen(false)}
                    data-testid="bag-checkout-btn"
                    className="pill-btn pill-btn--kumkum flex-1 justify-center"
                  >
                    <span>Proceed to Checkout</span>
                    <span className="pill-btn__circle">→</span>
                  </Link>
                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pill-btn pill-btn--paper flex-1 justify-center"
                    >
                      <span>WhatsApp</span>
                      <span className="pill-btn__circle">↗</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={clearBag}
                    data-testid="bag-clear-btn"
                    className="pill-btn pill-btn--paper px-4"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Wishlist Drawer */}
      {wishlistOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
          <div
            className="fixed inset-0"
            onClick={() => setWishlistOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Wishlist"
            data-testid="wishlist-drawer"
            className="relative z-10 flex h-full w-full max-w-md flex-col bg-white text-[#15110d] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#15110d]/10 px-6 py-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#b8862f]">
                  {BRAND.name} · Saved Silks
                </p>
                <h2 className="text-xl font-extrabold tracking-tight">
                  Wishlist ({safeWishlist.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWishlistOpen(false)}
                aria-label="Close wishlist"
                className="icon-circle-btn"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {safeWishlist.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12">
                  <p className="text-lg font-semibold">No saved weaves yet.</p>
                  <p className="mt-2 max-w-xs text-sm text-[#6f685f]">
                    Tap the heart icon on any saree or look to keep it close for comparison.
                  </p>
                </div>
              ) : (
                <ul className="space-y-4">
                  {safeWishlist.map((item) => (
                    <li
                      key={item.productId}
                      className="flex items-center gap-4 border-b border-[#15110d]/10 pb-4"
                    >
                      <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-[#faf8f4] p-1 flex items-center justify-center">
                        <MediaSlot
                          src={item.image}
                          alt={item.name}
                          skuLabel={item.productId}
                          fallbackLabel={item.name}
                          viewType="catalogue-card"
                          className="h-full w-full !p-1 text-[8px]"
                          imgClassName="h-full w-full object-contain"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Link
                          href={`/sarees/${item.slug}`}
                          onClick={() => setWishlistOpen(false)}
                          className="text-sm font-bold text-[#15110d] hover:text-[#8e1b2c]"
                        >
                          {item.name}
                        </Link>
                        <p className="text-xs text-[#6f685f]">
                          {item.category} · {formatINR(item.pricePaise)}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              addToBag({
                                uid: item.productId,
                                productId: item.productId,
                                slug: item.slug,
                                name: item.name,
                                subtitle: item.category,
                                sectionSource: "Wishlist",
                                image: item.image,
                                unitPricePaise: item.pricePaise,
                              });
                              removeFromWishlist(item.productId);
                            }}
                            className="rounded-full bg-[#8e1b2c] px-3.5 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            Move to bag
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromWishlist(item.productId)}
                            className="text-xs text-[#6f685f] hover:text-[#15110d] px-2 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { BRAND } from "@/config/brand";
import type { CatalogueSaree } from "@/content/schemas";
import { MediaSlot } from "@/components/MediaSlot";
import { computeShippingPaise, formatINR } from "@/lib/pricing";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";

const TAILORING_OPTIONS = [
  "Unstitched 0.85m piece (included)",
  "Fitted Blouse — Size 34",
  "Fitted Blouse — Size 36",
  "Fitted Blouse — Size 38",
  "Fitted Blouse — Size 40",
  "Fitted Blouse — Size 42",
] as const;

export function SareeDetailActions({ saree }: { saree: CatalogueSaree }) {
  const router = useRouter();
  const hydrated = useAtelierHydrated();
  const addToBag = useAtelierStore((s) => s.addToBag);
  const toggleWishlist = useAtelierStore((s) => s.toggleWishlist);
  const wishlist = useAtelierStore((s) => s.wishlist);
  const lastOrigin = useAtelierStore((s) => s.lastOrigin);

  const [blouseChoice, setBlouseChoice] = useState<string>(TAILORING_OPTIONS[0]);
  const [pinCode, setPinCode] = useState("");
  const [pinResult, setPinResult] = useState<string | null>(null);
  const [closeupOpen, setCloseupOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pulse, setPulse] = useState(false);

  const isWishlisted = hydrated && wishlist.some((w) => w.productId === saree.id);
  const matchedSize = blouseChoice.match(/Size (\d+)/)?.[1];

  const handlePinCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinCode.replace(/\D/g, "");
    if (!/^[1-9]\d{5}$/.test(cleaned)) {
      setPinResult("Enter a valid 6-digit Indian PIN code.");
      return;
    }
    try {
      const res = await fetch(
        `/api/serviceability?pin=${encodeURIComponent(cleaned)}&subtotalPaise=${saree.pricePaise}`
      );
      const data = (await res.json()) as {
        validFormat: boolean;
        configured: boolean;
        serviceable: boolean;
        message: string;
        standardFeePaise?: number;
      };
      setPinResult(data.message);
    } catch {
      if (!BRAND.commerce.hasDeliveryEstimator) {
        setPinResult(
          `PIN ${cleaned} format validated. Delivery zones and carrier SLAs require merchant fulfillment configuration (NEXT_PUBLIC_DELIVERY_CONFIGURED or seeded service_zones).`
        );
        return;
      }
      const shipping = computeShippingPaise(saree.pricePaise, cleaned);
      setPinResult(
        `PIN ${cleaned}: Shipping rule ${shipping === 0 ? "Complimentary over ₹15,000" : formatINR(shipping)}.`
      );
    }
  };

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleBackToOrigin = () => {
    if (lastOrigin && window.history.length > 1) {
      router.back();
    } else {
      router.push("/#catalogue");
    }
  };

  return (
    <div className="space-y-5">
      {/* Blouse Tailoring Option */}
      <div className="rounded-2xl border border-[#15110d]/10 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#6f685f]">
            {BRAND.commerce.hasAuthoritativeInventory
              ? `Live availability: ${saree.stockCount ?? 0}`
              : "Catalog preview · Authoritative inventory unconfigured"}
          </span>
          <span className="text-[#6f685f]">Includes 0.85m coordinated blouse piece</span>
        </div>

        <div>
          <label
            htmlFor="saree-blouse-select"
            className="block text-xs font-semibold uppercase tracking-wider text-[#6f685f] mb-1.5"
          >
            Blouse option
          </label>
          <select
            id="saree-blouse-select"
            value={blouseChoice}
            onChange={(e) => setBlouseChoice(e.target.value)}
            data-testid="saree-detail-blouse-select"
            className="w-full h-10 rounded-xl border border-[#15110d]/15 bg-[#faf8f4] px-3 text-sm font-medium text-[#15110d] cursor-pointer"
          >
            {TAILORING_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Primary Add & Wishlist Actions */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            addToBag({
              uid: matchedSize ? `${saree.id}-sz${matchedSize}` : saree.id,
              productId: saree.id,
              slug: saree.slug,
              name: saree.name,
              subtitle: `${saree.category}${matchedSize ? ` · Size ${matchedSize}` : ""}`,
              sectionSource: "Saree Detail",
              image: saree.image,
              unitPricePaise: saree.pricePaise,
              ...(matchedSize ? { size: matchedSize } : {}),
            });
            setPulse(true);
            window.setTimeout(() => setPulse(false), 1100);
          }}
          data-testid="saree-detail-add-btn"
          className="pill-btn pill-btn--kumkum"
        >
          <span>{pulse ? "Added to bag" : "Add to bag"}</span>
          <span className="pill-btn__circle">{pulse ? "✓" : "+"}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            toggleWishlist({
              productId: saree.id,
              slug: saree.slug,
              name: saree.name,
              category: saree.category,
              pricePaise: saree.pricePaise,
              image: saree.image,
            })
          }
          aria-pressed={isWishlisted}
          className="pill-btn pill-btn--paper"
        >
          <span>{isWishlisted ? "Saved in wishlist" : "Save to wishlist"}</span>
          <span className="pill-btn__circle">{isWishlisted ? "♥" : "♡"}</span>
        </button>

        <button
          type="button"
          onClick={() => setCloseupOpen((v) => !v)}
          data-testid="saree-detail-closeup-toggle"
          aria-pressed={closeupOpen}
          className="pill-btn pill-btn--paper text-xs"
        >
          <span>{closeupOpen ? "Hide weave loupe" : "Inspect textile weave"}</span>
        </button>
      </div>

      {/* Expandable Magnified Fabric Weave & Measurements Panel */}
      {closeupOpen && (
        <div
          data-testid="saree-detail-closeup-panel"
          className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-[#b8862f]/35 bg-white p-4"
        >
          <div
            className="relative h-40 overflow-hidden rounded-xl border border-[#b8862f]/30 flex items-center justify-center p-2"
            style={{ background: saree.cardBaseHex }}
          >
            <MediaSlot
              src={saree.image}
              alt={`${saree.name} magnified silk weave`}
              material={saree.material}
              skuLabel={saree.id}
              fallbackLabel={`${saree.name} weave`}
              viewType="catalogue-card"
              className="h-full w-full"
              imgClassName="h-full w-full object-cover scale-[2.2] origin-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-25 mix-blend-overlay"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(0deg, #fff 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, #000 0 1px, transparent 1px 4px)",
              }}
            />
            <span className="absolute bottom-2 left-2 rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-medium text-[#e2b65c]">
              Magnified weave &amp; border preview
            </span>
          </div>
          <dl className="grid grid-cols-1 gap-1.5 text-xs text-[#6f685f] content-center">
            <div>
              <dt className="font-semibold text-[#15110d] inline">Length: </dt>
              <dd className="inline">6.25 m total (5.4 m drape + 0.85 m blouse)</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#15110d] inline">Width: </dt>
              <dd className="inline">1.18 m standard heirloom loom width</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#15110d] inline">Pattern: </dt>
              <dd className="inline">{saree.material.pattern}</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#15110d] inline">Care: </dt>
              <dd className="inline">Dry clean only; refold seasonally in unbleached muslin away from direct light.</dd>
            </div>
          </dl>
        </div>
      )}

      {/* PIN Code Estimator + Share + Back to Originating Scene */}
      <div className="rounded-2xl border border-[#15110d]/10 bg-white p-4 space-y-3">
        <form onSubmit={handlePinCheck} className="flex flex-wrap items-center gap-2">
          <label htmlFor="saree-pin-input" className="text-xs font-semibold text-[#15110d]">
            Delivery estimate:
          </label>
          <input
            id="saree-pin-input"
            data-testid="saree-pin-input"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={pinCode}
            onChange={(e) => setPinCode(e.target.value)}
            placeholder="6-digit PIN (e.g. 600004)"
            className="h-9 w-44 rounded-full border border-[#15110d]/20 bg-[#faf8f4] px-3.5 text-xs focus:border-[#b8862f] focus:outline-none"
          />
          <button
            type="submit"
            data-testid="saree-pin-btn"
            className="h-9 rounded-full border border-[#15110d]/20 px-4 text-xs font-semibold text-[#15110d] hover:border-[#b8862f] cursor-pointer"
          >
            Check PIN
          </button>
        </form>
        {pinResult && (
          <p data-testid="saree-pin-result" className="text-xs text-[#6f685f]" role="status">
            {pinResult}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#15110d]/10">
          <button
            type="button"
            onClick={handleBackToOrigin}
            data-testid="saree-detail-back-btn"
            className="text-xs font-semibold text-[#8e1b2c] hover:underline cursor-pointer"
          >
            ← Back to originating scene
          </button>

          <button
            type="button"
            onClick={handleCopyShare}
            data-testid="saree-share-btn"
            className="text-xs font-semibold text-[#6f685f] hover:text-[#15110d] cursor-pointer"
          >
            {copiedLink ? "✓ Link copied" : "Copy shareable link"}
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { BRAND } from "@/config/brand";
import type { RailPiece } from "@/content/schemas";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";

/**
 * Interactive purchase, blouse sizing (when applicable), wishlist, availability, and navigation
 * controls for rail-exclusive pieces at /pieces/[slug].
 */
export function RailPieceDetailActions({ piece }: { piece: RailPiece }) {
  const router = useRouter();
  const hydrated = useAtelierHydrated();
  const addToBag = useAtelierStore((s) => s.addToBag);
  const toggleWishlist = useAtelierStore((s) => s.toggleWishlist);
  const wishlist = useAtelierStore((s) => s.wishlist);

  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [availabilityOpen, setAvailabilityOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pulse, setPulse] = useState(false);

  const isWishlisted = hydrated && wishlist.some((w) => w.productId === piece.productId);
  const needsSize = piece.hasSizes && (!selectedSize || !(piece.sizes ?? []).includes(selectedSize));

  const handleAdd = () => {
    if (needsSize) return;
    addToBag({
      uid: `${piece.productId}-${selectedSize ?? "std"}`,
      productId: piece.productId,
      slug: piece.slug,
      name: piece.name,
      subtitle: piece.kindLabel,
      sectionSource: "The Rail",
      image: piece.frontImage,
      unitPricePaise: piece.pricePaise,
      ...(selectedSize ? { size: selectedSize } : {}),
    });
    setPulse(true);
    window.setTimeout(() => setPulse(false), 1100);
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

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#15110d]/10 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#6f685f]">
            {BRAND.commerce.hasAuthoritativeInventory
              ? "Live rail inventory verification enabled at checkout"
              : piece.demoAvailabilityNote}
          </span>
        </div>

        {piece.hasSizes && piece.sizes && piece.sizes.length > 0 && (
          <div className="pt-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6f685f] mb-2">
              Select size
            </p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Select garment size">
              {piece.sizes.map((size) => {
                const active = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    aria-pressed={active}
                    data-testid={`piece-size-${size}`}
                    className="h-10 w-10 rounded-xl border text-xs font-semibold transition cursor-pointer"
                    style={{
                      borderColor: active ? "#8e1b2c" : "rgba(21,17,13,0.18)",
                      background: active ? "#8e1b2c" : "#ffffff",
                      color: active ? "#ffffff" : "#15110d",
                    }}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={needsSize}
          onClick={handleAdd}
          data-testid="piece-detail-add-btn"
          className="pill-btn pill-btn--kumkum cursor-pointer disabled:cursor-not-allowed"
        >
          <span>{needsSize ? "Select a size" : pulse ? "Added to bag" : "Add to bag"}</span>
          {!needsSize && <span className="pill-btn__circle">{pulse ? "✓" : "+"}</span>}
        </button>

        <button
          type="button"
          onClick={() =>
            toggleWishlist({
              productId: piece.productId,
              slug: piece.slug,
              name: piece.name,
              category: piece.kindLabel,
              pricePaise: piece.pricePaise,
              image: piece.frontImage,
            })
          }
          aria-pressed={isWishlisted}
          data-testid="piece-detail-wishlist-btn"
          className="pill-btn pill-btn--paper cursor-pointer"
        >
          <span>{isWishlisted ? "Saved in wishlist" : "Save to wishlist"}</span>
          <span className="pill-btn__circle">{isWishlisted ? "♥" : "♡"}</span>
        </button>
      </div>

      <div className="rounded-2xl border border-[#15110d]/10 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setAvailabilityOpen((v) => !v)}
            aria-expanded={availabilityOpen}
            data-testid="piece-availability-toggle"
            className="text-xs font-semibold text-[#6f685f] underline underline-offset-4 hover:text-[#15110d] cursor-pointer"
          >
            See availability
          </button>

          <button
            type="button"
            onClick={() => router.push("/#rail")}
            className="text-xs font-semibold text-[#8e1b2c] hover:underline cursor-pointer"
          >
            ← Back to The Rack
          </button>

          <button
            type="button"
            onClick={handleCopyShare}
            className="text-xs font-semibold text-[#6f685f] hover:text-[#15110d] cursor-pointer"
          >
            {copiedLink ? "✓ Link copied" : "Copy shareable link"}
          </button>
        </div>

        {availabilityOpen && (
          <p className="text-xs leading-relaxed text-[#6f685f]">
            {piece.demoAvailabilityNote}. Added items enter your live shopping bag and validate against server inventory on checkout.
          </p>
        )}
      </div>
    </div>
  );
}

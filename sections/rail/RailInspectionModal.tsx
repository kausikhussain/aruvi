"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { getSareeBySlug } from "@/content/catalogue";
import type { RailPiece } from "@/content/schemas";
import { isApprovedMediaPath } from "@/content/shotRequests";
import { MediaSlot } from "@/components/MediaSlot";
import { formatINR } from "@/lib/pricing";

export interface RailInspectionModalProps {
  piece: RailPiece;
  activeIndex: number;
  totalInCategory: number;
  frontSide: "front" | "back";
  selectedSize: string | null;
  sizeHelpOpen: boolean;
  addedPulse: boolean;
  isWishlisted: boolean;
  onChangeSide: (side: "front" | "back") => void;
  onSelectSize: (size: string) => void;
  onToggleSizeHelp: () => void;
  onAddToBag: () => void;
  onToggleWishlist: () => void;
  onStep: (delta: number) => void;
  onClose: () => void;
}

/**
 * Full-viewport translucent inspection showcase over the dimmed rail matching reference 09.
 * Displays the authentic wooden-hanger front cutout (or calibrated shot-slate for unshot reverse /
 * pending blouse garments), conditional blouse sizes, wishlist sync, Bag CTA, and verified availability.
 */
export function RailInspectionModal({
  piece,
  activeIndex,
  totalInCategory,
  frontSide,
  selectedSize,
  sizeHelpOpen,
  addedPulse,
  isWishlisted,
  onChangeSide,
  onSelectSize,
  onToggleSizeHelp,
  onAddToBag,
  onToggleWishlist,
  onStep,
  onClose,
}: RailInspectionModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const [availabilityPieceId, setAvailabilityPieceId] = useState<string | null>(null);

  const matchedCatalogueSaree = getSareeBySlug(piece.slug);
  const detailHref = matchedCatalogueSaree
    ? `/sarees/${matchedCatalogueSaree.slug}`
    : `/pieces/${piece.slug}`;
  const showingImagePath = frontSide === "front" ? piece.frontImage : piece.backImage;
  const hasRealImage = isApprovedMediaPath(showingImagePath);
  const availabilityOpen = availabilityPieceId === piece.id;

  // Focus initial Close button + trap Tab + handle Escape & ArrowLeft/ArrowRight keys
  useEffect(() => {
    const modalEl = modalRef.current;
    const focusTimer = requestAnimationFrame(() => {
      const closeBtn = modalEl?.querySelector<HTMLElement>('[data-testid="rail-close-btn"]');
      closeBtn?.focus();
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowLeft" && totalInCategory > 1) {
        e.preventDefault();
        onStep(-1);
        return;
      }
      if (e.key === "ArrowRight" && totalInCategory > 1) {
        e.preventDefault();
        onStep(1);
        return;
      }
      if (e.key === "Tab" && modalEl) {
        const focusables = Array.from(
          modalEl.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(focusTimer);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, onStep, totalInCategory]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Inspecting ${piece.name}`}
      data-testid="rail-detail-modal"
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto px-4 py-6 md:px-[var(--gutter)] md:py-8 backdrop-blur-[4px] transition-opacity duration-300"
      style={{
        background:
          "linear-gradient(180deg, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.78) 66%, rgba(255,255,255,0.97) 92%, #ffffff 100%)",
      }}
    >
      {/* Top-right Prev / Next / Close Bar */}
      <div className="mx-auto flex w-full max-w-[1440px] justify-end gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onStep(-1)}
          aria-label="Previous piece on rail"
          data-testid="rail-modal-prev"
          className="icon-circle-btn cursor-pointer"
        >
          ←
        </button>
        <button
          type="button"
          onClick={() => onStep(1)}
          aria-label="Next piece on rail"
          data-testid="rail-modal-next"
          className="icon-circle-btn cursor-pointer"
        >
          →
        </button>
        <button
          type="button"
          onClick={onClose}
          data-testid="rail-close-btn"
          aria-label="Return piece to rail"
          className="pill-btn pill-btn--paper !px-5 cursor-pointer"
        >
          <span>Close</span>
          <span aria-hidden="true">✕</span>
        </button>
      </div>

      {/* Center Taken-Off Hanger Display + Product Details */}
      <div className="mx-auto grid w-full max-w-[1280px] flex-1 min-h-0 grid-cols-1 md:grid-cols-12 items-center gap-6 py-4">
        <div className="md:col-span-6 flex h-full items-center justify-center">
          {hasRealImage ? (
            <div className="relative h-[44vh] max-h-[560px] md:h-[66vh] md:max-h-[700px] aspect-[3/5] transition-transform duration-300 ease-out">
              <MediaSlot
                src={showingImagePath}
                alt={`${piece.name} (${frontSide} view on wooden hanger)`}
                material={piece.material}
                skuLabel={piece.productId}
                fallbackLabel={`${piece.name} (${frontSide})`}
                viewType="rail-garment"
                loading="eager"
                imgClassName="h-full w-full object-contain drop-shadow-[0_26px_40px_rgba(21,17,13,0.22)] transition-transform duration-500"
              />
            </div>
          ) : (
            <MediaSlot
              src={showingImagePath}
              alt={`${piece.name} (${frontSide} view)`}
              material={piece.material}
              skuLabel={piece.productId}
              fallbackLabel={`${piece.name} (${frontSide})`}
              viewType="rail-garment"
              loading="eager"
              className="h-[44vh] md:h-[52vh] w-[280px] md:w-[330px] shadow-md"
            />
          )}
        </div>

        <div className="md:col-span-6 flex flex-col items-start gap-3">
          <span className="atelier-eyebrow">
            {piece.kindLabel} · {activeIndex + 1} of {totalInCategory}
          </span>
          <h3 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-[#15110d]">
            {piece.name}
          </h3>
          <p className="text-2xl font-extrabold text-[#8e1b2c]">
            {formatINR(piece.pricePaise)}
          </p>

          {/* Front / Back View Switch */}
          <div
            className="inline-flex rounded-full bg-[#f5efe6] p-1 border border-[#15110d]/10"
            role="group"
            aria-label="Garment angle"
          >
            {(["front", "back"] as const).map((side) => (
              <button
                key={side}
                type="button"
                onClick={() => onChangeSide(side)}
                aria-pressed={frontSide === side}
                data-testid={`rail-view-${side}`}
                className="rounded-full px-5 py-1.5 text-xs font-semibold capitalize transition cursor-pointer"
                style={{
                  background: frontSide === side ? "#ffffff" : "transparent",
                  color: "#15110d",
                  boxShadow: frontSide === side ? "0 2px 8px rgba(0,0,0,0.08)" : "none",
                }}
              >
                {side}
              </button>
            ))}
          </div>

          {/* Blouse Size Selector (strictly rendered only for garments defining sizes) */}
          {piece.hasSizes && piece.sizes && piece.sizes.length > 0 && (
            <div className="mt-1 w-full max-w-[340px]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-xs font-semibold text-[#6f685f]">
                  Optional fitted blouse size · <span className="text-[#216e34]">Available</span>
                </p>
                <button
                  type="button"
                  onClick={onToggleSizeHelp}
                  aria-expanded={sizeHelpOpen}
                  data-testid="rail-size-help-toggle"
                  className="text-xs font-semibold text-[#8e1b2c] underline underline-offset-2 cursor-pointer"
                >
                  {sizeHelpOpen ? "Hide size guide" : "Size help"}
                </button>
              </div>
              {sizeHelpOpen && (
                <div
                  data-testid="rail-size-help-panel"
                  className="mb-2.5 rounded-xl border border-[#b8862f]/30 bg-[#faf8f4] p-2.5 text-[11px] leading-relaxed text-[#6f685f]"
                >
                  Blouse sizes reflect bust circumference in inches: 34 (86 cm), 36 (91 cm), 38 (97 cm), 40 (102 cm), 42 (107 cm). Included unstitched silk yardage allows local tailoring.
                </div>
              )}
              <div className="flex flex-wrap gap-2" role="group" aria-label="Select blouse size">
                {piece.sizes.map((size) => {
                  const active = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => onSelectSize(size)}
                      aria-pressed={active}
                      data-testid={`rail-size-${size}`}
                      className="h-11 w-11 rounded-xl border text-sm font-semibold transition cursor-pointer"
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

          {/* Add to Bag (disabled as "Select a size" until size chosen) + Wishlist */}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={piece.hasSizes && !selectedSize}
              onClick={onAddToBag}
              data-testid="rail-add-btn"
              className="pill-btn pill-btn--kumkum cursor-pointer disabled:cursor-not-allowed"
            >
              <span>
                {piece.hasSizes && !selectedSize
                  ? "Select a size"
                  : addedPulse
                    ? "Added to bag"
                    : "Add to bag"}
              </span>
              {(!piece.hasSizes || selectedSize) && (
                <span className="pill-btn__circle">{addedPulse ? "✓" : "+"}</span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleWishlist}
              aria-label={isWishlisted ? `Remove ${piece.name} from wishlist` : `Save ${piece.name} to wishlist`}
              aria-pressed={isWishlisted}
              data-testid="rail-wishlist-btn"
              className="icon-circle-btn cursor-pointer"
              style={{ color: isWishlisted ? "#8e1b2c" : "#15110d" }}
            >
              {isWishlisted ? "♥" : "♡"}
            </button>

            <Link
              href={detailHref}
              onClick={onClose}
              data-testid="rail-detail-route-link"
              className="text-xs font-semibold text-[#8e1b2c] underline underline-offset-4 hover:text-[#15110d]"
            >
              View full details →
            </Link>
          </div>

          {/* Interactive Availability Info matching reference 09 */}
          <div>
            <button
              type="button"
              onClick={() =>
                setAvailabilityPieceId((prev) => (prev === piece.id ? null : piece.id))
              }
              aria-expanded={availabilityOpen}
              data-testid="rail-availability-toggle"
              className="text-xs font-medium text-[#6f685f] underline underline-offset-4 hover:text-[#15110d] cursor-pointer"
            >
              See availability
            </button>
            {availabilityOpen && (
              <div
                data-testid="rail-availability-panel"
                className="mt-2 rounded-xl border border-[#15110d]/10 bg-white/95 p-3 text-xs leading-relaxed text-[#6f685f] max-w-md shadow-sm"
              >
                <p className="font-semibold text-[#15110d]">{piece.demoAvailabilityNote}</p>
                <p className="mt-1">
                  Added items enter your live bag with server-verified stock reservation during checkout.
                  <Link href="/visit-the-store" onClick={onClose} className="ml-1 font-semibold text-[#8e1b2c] underline">
                    Book atelier viewing
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="h-2 shrink-0" />
    </div>,
    document.body
  );
}

"use client";

import React from "react";
import Link from "next/link";
import type { CatalogueSaree } from "@/content/schemas";
import { isApprovedMediaPath } from "@/content/shotRequests";
import { MediaSlot } from "@/components/MediaSlot";
import { formatINR } from "@/lib/pricing";
import { versionedMediaUrl } from "@/lib/mediaVersion";

export interface SareeProductCardProps {
  saree: CatalogueSaree;
  variant: "arc" | "list";
  isCentered?: boolean;
  isHovered?: boolean;
  isWishlisted: boolean;
  justAdded: boolean;
  loading?: "eager" | "lazy";
  style?: React.CSSProperties;
  onHover?: (hovered: boolean) => void;
  onNavigateOrigin: () => void;
  onToggleWishlist: () => void;
  onAddToBag: () => void;
}

/**
 * Luxury saree showcase card used across both the signature desktop/mobile Arc Wheel
 * and accessible List Grid view. Approved transparent portrait cutouts rise cleanly
 * above the silk card edge and ground flush onto the woven gold zari divider strip.
 */
export function SareeProductCard({
  saree,
  variant,
  isCentered = false,
  isHovered = false,
  isWishlisted,
  justAdded,
  loading = "lazy",
  style,
  onHover,
  onNavigateOrigin,
  onToggleWishlist,
  onAddToBag,
}: SareeProductCardProps) {
  const hasRealPortrait = isApprovedMediaPath(saree.image);

  if (variant === "list") {
    return (
      <article
        data-testid={`catalogue-list-card-${saree.id}`}
        className="group flex flex-col rounded-2xl border border-[#15110d]/12 bg-[#faf8f4] p-3 transition hover:border-[#b8862f]/60 hover:shadow-md"
      >
        <Link
          href={`/sarees/${saree.slug}`}
          onClick={onNavigateOrigin}
          className="relative block w-full shrink-0 aspect-[3/4] overflow-hidden rounded-xl"
          style={{ background: saree.cardBaseHex }}
        >
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 34%, ${saree.haloAccent} 0%, ${saree.cardBaseHex} 84%)`,
            }}
          />
          <div className="absolute inset-0 z-10">
            <MediaSlot
              src={saree.image}
              alt={saree.name}
              material={saree.material}
              skuLabel={saree.id}
              fallbackLabel={saree.name}
              weaveNote={saree.weaveLabel}
              viewType="catalogue-card"
              dark={!hasRealPortrait}
              loading={loading}
              className="h-full w-full !rounded-xl !border-0"
              imgClassName="h-full w-full object-contain object-bottom pt-2 drop-shadow-[0_10px_20px_rgba(12,6,8,0.28)] transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 z-20 h-3 border-t border-[#f7df94]/70"
            style={{
              backgroundColor: saree.material.borderHex,
              backgroundImage: `url('${versionedMediaUrl("/media/textures/zari-border.webp")}')`,
              backgroundSize: "140px 100%",
              backgroundRepeat: "repeat-x",
            }}
          />
        </Link>

        <div className="pt-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/sarees/${saree.slug}`}
              onClick={onNavigateOrigin}
              className="block truncate text-sm font-bold text-[#15110d] hover:text-[#8e1b2c]"
            >
              {saree.name}
            </Link>
            <p className="text-[11px] text-[#6f685f]">
              {saree.category} · {saree.color}
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-[#8e1b2c]">
              {formatINR(saree.pricePaise)}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleWishlist}
              aria-label={isWishlisted ? `Remove ${saree.name} from wishlist` : `Save ${saree.name} to wishlist`}
              aria-pressed={isWishlisted}
              className="icon-circle-btn !w-8 !h-8 text-xs cursor-pointer"
              style={{ color: isWishlisted ? "#8e1b2c" : "#15110d" }}
            >
              {isWishlisted ? "♥" : "♡"}
            </button>
            <button
              type="button"
              onClick={onAddToBag}
              aria-label={`Add ${saree.name} to bag`}
              data-testid={`catalogue-list-add-${saree.id}`}
              className="icon-circle-btn !w-8 !h-8 !bg-[#8e1b2c] !text-white text-xs cursor-pointer"
            >
              {justAdded ? "✓" : "+"}
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      data-testid={`catalogue-card-${saree.id}`}
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      className="absolute flex flex-col justify-end w-[72vw] max-w-[300px] sm:max-w-none sm:w-[340px] md:w-[400px] lg:w-[450px] h-[82%] max-h-[545px] md:max-h-[585px] transition-[opacity] duration-300"
      style={style}
    >
      {/* Silk Card Box with Rotating Lotus Mandala Halo & Real Woven Zari Divider */}
      <div
        className="relative h-[84%] w-full overflow-visible rounded-[24px] shadow-[0_22px_48px_rgba(21,17,13,0.18)]"
        style={{ background: saree.cardBaseHex }}
      >
        {/* Clipped Silk Backdrop + Turning Lotus Mandala Filigree */}
        <div className="absolute inset-0 overflow-hidden rounded-[24px]">
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 34%, ${saree.haloAccent} 0%, ${saree.cardBaseHex} 84%)`,
            }}
          />
          <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 w-[112%] opacity-38">
            <svg
              aria-hidden="true"
              viewBox="0 0 240 240"
              className="w-full h-auto"
              style={{
                animation:
                  isCentered || isHovered
                    ? "aruvi-halo-spin 30s linear infinite"
                    : "none",
              }}
            >
              <circle cx="120" cy="120" r="108" fill="none" stroke="#fff4d2" strokeWidth="1" strokeDasharray="2 3" />
              <circle cx="120" cy="120" r="98" fill="none" stroke="#fff4d2" strokeWidth="1.2" />
              <circle cx="120" cy="120" r="76" fill="none" stroke="#fff4d2" strokeWidth="1" strokeDasharray="3 4" />
              <circle cx="120" cy="120" r="54" fill="none" stroke="#fff4d2" strokeWidth="1.2" />
              <circle cx="120" cy="120" r="34" fill="none" stroke="#fff4d2" strokeWidth="1" />
              {Array.from({ length: 16 }).map((_, rIdx) => (
                <g key={rIdx} transform={`rotate(${rIdx * 22.5} 120 120)`}>
                  <path
                    d="M 120 14 C 127 26 127 38 120 46 C 113 38 113 26 120 14 Z"
                    fill="none"
                    stroke="#fff4d2"
                    strokeWidth="1"
                  />
                  <path
                    d="M 120 48 C 125 58 125 68 120 76 C 115 68 115 58 120 48 Z"
                    fill="rgba(255,244,210,0.16)"
                    stroke="#fff4d2"
                    strokeWidth="0.9"
                  />
                  <circle cx="120" cy="24" r="2" fill="#fff4d2" />
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* Portrait Cutout Rising Above Top Rim & Seated Flush Into Woven Zari Divider */}
        <Link
          href={`/sarees/${saree.slug}`}
          onClick={onNavigateOrigin}
          aria-label={`View ${saree.name} details`}
          className={`absolute inset-x-0 z-10 flex items-end justify-center overflow-visible ${
            hasRealPortrait ? "-top-[19%] bottom-[21.5%]" : "top-[10%] bottom-[23.5%]"
          }`}
        >
          <MediaSlot
            src={saree.image}
            alt={saree.name}
            material={saree.material}
            skuLabel={saree.id}
            fallbackLabel={saree.name}
            weaveNote={saree.weaveLabel}
            viewType="catalogue-card"
            dark={!hasRealPortrait}
            loading={loading}
            className={
              hasRealPortrait
                ? "h-full w-full"
                : "h-[88%] w-[78%] self-center !bg-[#1c0b12]/68 !border-[#f7df94]/40 shadow-lg"
            }
            imgClassName="h-full w-auto max-w-[96%] object-contain object-bottom drop-shadow-[0_14px_24px_rgba(12,6,8,0.34)] transition-transform duration-300"
          />
        </Link>

        {/* Authentic Woven Kanjivaram Gold Zari Divider Strip */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-[21.5%] z-20 h-7 md:h-8 overflow-hidden border-y border-[#f7df94]"
          style={{
            background: `linear-gradient(180deg, ${saree.material.borderHex} 0%, ${saree.material.weftHex} 100%)`,
          }}
        >
          <div
            className="h-full w-full opacity-90"
            style={{
              backgroundImage: `url('${versionedMediaUrl("/media/textures/zari-border.webp")}')`,
              backgroundSize: "190px 100%",
              backgroundRepeat: "repeat-x",
              mixBlendMode: "screen",
            }}
          />
        </div>

        {/* Wishlist Heart Button (top right) */}
        <button
          type="button"
          onClick={onToggleWishlist}
          aria-label={isWishlisted ? `Remove ${saree.name} from wishlist` : `Save ${saree.name} to wishlist`}
          aria-pressed={isWishlisted}
          className="absolute right-3 top-3 z-30 flex h-8 w-8 md:h-9 md:w-9 items-center justify-center rounded-full bg-white/95 text-sm shadow-md transition hover:scale-105 cursor-pointer"
          style={{ color: isWishlisted ? "#8e1b2c" : "#15110d" }}
        >
          {isWishlisted ? "♥" : "♡"}
        </button>

        {/* Bottom Footer Band: Saree Name Link, INR Price & Add to Bag Pill */}
        <div
          className="absolute inset-x-0 bottom-0 z-20 flex h-[22%] items-center justify-between gap-2 rounded-b-[22px] px-4 py-2 text-white"
          style={{
            background: `linear-gradient(180deg, ${saree.material.borderHex} 0%, #2a0c18 100%)`,
          }}
        >
          <div className="min-w-0">
            <Link
              href={`/sarees/${saree.slug}`}
              onClick={onNavigateOrigin}
              className="block truncate text-sm md:text-[15px] font-bold leading-tight text-white hover:text-[#e2b65c]"
            >
              {saree.name}
            </Link>
            <p className="mt-0.5 text-xs font-semibold text-[#f3d485]">
              {formatINR(saree.pricePaise)}
            </p>
          </div>

          <button
            type="button"
            onClick={onAddToBag}
            aria-label={`Add ${saree.name} to bag`}
            data-testid={`catalogue-add-${saree.id}`}
            className="flex h-9 w-9 md:h-10 md:w-10 shrink-0 items-center justify-center rounded-full border border-[#e2b65c]/75 bg-[#e2b65c]/15 text-base font-bold text-[#f7df94] transition hover:bg-[#e2b65c] hover:text-[#15110d] cursor-pointer"
          >
            {justAdded ? "✓" : "+"}
          </button>
        </div>
      </div>
    </article>
  );
}

"use client";

import React from "react";
import type { RailPiece } from "@/content/schemas";
import { isApprovedMediaPath } from "@/content/shotRequests";
import { MediaSlot } from "@/components/MediaSlot";
import { versionedAvifUrl, versionedMediaUrl } from "@/lib/mediaVersion";
import { formatINR } from "@/lib/pricing";

export interface RailGarmentButtonProps {
  piece: RailPiece;
  slopeOffsetPx: number;
  overlapZIndex: number;
  slotWidthPx?: number | string;
  slotMarginLeftPx?: number | string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  attachButtonRef: (el: HTMLButtonElement | null) => void;
  onSelect: () => void;
}

/**
 * Single hanging silk garment or calibrated studio shot slate on the slanted brass rail.
 * Approved wood-hanger photographs align directly to the rod via their real steel hooks
 * without synthetic wire overlays and pivot smoothly from the hook crown during brushing.
 */
export function RailGarmentButton({
  piece,
  slopeOffsetPx,
  overlapZIndex,
  slotWidthPx,
  slotMarginLeftPx,
  loading = "lazy",
  fetchPriority,
  attachButtonRef,
  onSelect,
}: RailGarmentButtonProps) {
  const hasRealHanger = isApprovedMediaPath(piece.frontImage);
  const useExactDesktopGeometry =
    slotWidthPx !== undefined && slotMarginLeftPx !== undefined;

  return (
    <button
      ref={attachButtonRef}
      type="button"
      onClick={onSelect}
      aria-label={`Inspect ${piece.name} (${piece.kindLabel}, ${formatINR(piece.pricePaise)})`}
      data-testid={`rail-piece-${piece.id}`}
      className={`group relative shrink-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-[#b8862f] ${
        useExactDesktopGeometry
          ? ""
          : hasRealHanger
            ? "-ml-14 first:ml-0 md:-ml-16 lg:-ml-20 xl:-ml-[94px] 2xl:-ml-[102px] w-[246px] sm:w-[266px]"
            : "-ml-6 first:ml-0 md:-ml-9 lg:-ml-11 w-[210px] sm:w-[225px]"
      }`}
      style={{
        ...(useExactDesktopGeometry
          ? {
              width: typeof slotWidthPx === "number" ? `${slotWidthPx}px` : slotWidthPx,
              marginLeft:
                typeof slotMarginLeftPx === "number" ? `${slotMarginLeftPx}px` : slotMarginLeftPx,
            }
          : {}),
        marginTop: `${Math.round(slopeOffsetPx)}px`,
        transformOrigin: hasRealHanger ? "50% 2.6%" : "50% 0%",
        zIndex: overlapZIndex,
      }}
    >
      {/* Only show synthetic brass hook loop on unshot studio slates lacking a real hanger photograph */}
      {!hasRealHanger && (
        <span
          aria-hidden="true"
          className="mx-auto -mt-2.5 -mb-1 block h-6 w-3.5 rounded-t-full border-t-[3px] border-x-[2.5px] border-[#8b6621]"
        />
      )}

      {hasRealHanger ? (
        <div className="relative w-full aspect-[3/5]">
          <MediaSlot
            src={piece.frontImage}
            alt={piece.name}
            material={piece.material}
            skuLabel={piece.productId}
            fallbackLabel={piece.name}
            viewType="rail-garment"
            loading={loading}
            fetchPriority={fetchPriority}
            imgClassName="relative z-10 h-full w-full object-contain object-top drop-shadow-[0_18px_24px_rgba(21,17,13,0.22)] transition-transform duration-300 ease-out group-hover:scale-[1.035] group-focus-visible:scale-[1.035]"
          />
          {/* Subtle floor reflection echo beneath lower drape hems (never distorts garment itself) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[12%] -bottom-7 z-0 h-10 overflow-hidden opacity-[0.14] blur-[1.5px] transition-opacity duration-300 group-hover:opacity-[0.2]"
            style={{
              maskImage: "linear-gradient(180deg, rgba(0,0,0,0.85) 0%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(180deg, rgba(0,0,0,0.85) 0%, transparent 100%)",
            }}
          >
            <picture className="contents">
              {versionedAvifUrl(piece.frontImage) && (
                <source
                  srcSet={versionedAvifUrl(piece.frontImage)!}
                  type="image/avif"
                />
              )}
              <img
                src={versionedMediaUrl(piece.frontImage)}
                alt=""
                aria-hidden="true"
                loading={loading}
                decoding="async"
                className="h-full w-full object-cover object-bottom -scale-y-100"
              />
            </picture>
          </div>
        </div>
      ) : (
        <MediaSlot
          src={piece.frontImage}
          alt={piece.name}
          material={piece.material}
          skuLabel={piece.productId}
          fallbackLabel={piece.name}
          viewType="rail-garment"
          loading={loading}
          fetchPriority={fetchPriority}
          className="h-[310px] md:h-[385px] w-full shadow-sm"
        />
      )}

      {/* Subtle Hover / Keyboard Focus Caption Pill below garment */}
      <span className="pointer-events-none mt-2 block truncate rounded-full bg-white/90 px-2.5 py-0.5 text-center text-[11px] font-medium text-[#15110d] shadow-sm opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
        {piece.name} · {formatINR(piece.pricePaise)}
      </span>
    </button>
  );
}

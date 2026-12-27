"use client";

import React, { useState } from "react";
import type { SilkMaterial } from "@/content/schemas";
import { getShotRequestForPath, isApprovedMediaPath } from "@/content/shotRequests";
import { versionedAvifUrl, versionedMediaUrl } from "@/lib/mediaVersion";

export interface MediaSlotProps {
  src: string;
  alt: string;
  material?: SilkMaterial;
  skuLabel?: string;
  fallbackLabel?: string;
  viewType?:
    | "hero"
    | "look-model"
    | "look-piece"
    | "mood-portrait"
    | "catalogue-card"
    | "rail-garment"
    | "film-poster"
    | "bridal-portrait";
  className?: string;
  imgClassName?: string;
  imgStyle?: React.CSSProperties;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  dark?: boolean;
  /** Customer-facing weave or silk description shown gracefully when portrait photography is in curation */
  weaveNote?: string;
  /** Places specimen content in upper-middle third so center play buttons and bottom card titles never collide */
  compactTopAlign?: boolean;
}

/**
 * Governed media slot component:
 * - Renders real approved photography via <img> when present.
 * - On missing shoot approval OR network image failure, never substitutes another SKU photo
 *   or a cartoon paper-doll illustration: renders a refined, non-illustrated woven silk swatch
 *   plate calibrated to the garment's true warp, weft, zari, and border thread colours.
 */
export function MediaSlot({
  src,
  alt,
  material,
  skuLabel,
  fallbackLabel,
  viewType = "catalogue-card",
  className = "",
  imgClassName = "",
  imgStyle,
  loading = "lazy",
  fetchPriority,
  dark = false,
  weaveNote,
  compactTopAlign = false,
}: MediaSlotProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const approved = isApprovedMediaPath(src);
  const failed = failedSrc === src;
  const shotReq = getShotRequestForPath(src);

  if (approved && !failed) {
    const resolvedSrc = versionedMediaUrl(src, retryToken);
    const resolvedAvifSrc = versionedAvifUrl(src, retryToken);
    const imgEl = (
      <img
        src={resolvedSrc}
        alt={alt}
        loading={loading}
        decoding={fetchPriority === "high" ? "sync" : "async"}
        fetchPriority={fetchPriority}
        onError={() => setFailedSrc(src)}
        className={imgClassName || "h-full w-full object-contain"}
        style={imgStyle}
      />
    );
    if (resolvedAvifSrc) {
      return (
        <picture className="contents">
          <source srcSet={resolvedAvifSrc} type="image/avif" />
          {imgEl}
        </picture>
      );
    }
    return imgEl;
  }

  const warp = material?.warpHex ?? "#8e1b2c";
  const weft = material?.weftHex ?? "#4d0e1a";
  const zari = material?.zariHex ?? "#d9aa52";
  const border = material?.borderHex ?? "#2c060e";
  const textTone = dark ? "text-[#f7efe3]" : "text-[#15110d]";
  const mutedTone = dark ? "text-[#f7df94]/85" : "text-[#6f685f]";
  const eyebrowTone = dark ? "text-[#f3d485]" : "text-[#8e1b2c]";
  const surfaceBg = dark
    ? "bg-[#1a0b0e]/75 border-[#f7df94]/30"
    : "bg-[#faf8f4] border-[#b8862f]/25";
  const calmNote = weaveNote?.trim() || "Handwoven textile specimen · Lookbook photography in curation";

  return (
    <div
      role="img"
      aria-label={alt}
      data-testid="media-slot-shot-required"
      data-view={viewType}
      data-media-state={failed ? "load-failed" : "archival-swatch"}
      data-sku={shotReq?.sku ?? skuLabel ?? ""}
      className={`relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border p-4 text-center ${surfaceBg} ${className}`}
      style={{
        backgroundImage: dark
          ? `radial-gradient(circle at 50% 30%, ${zari}24 0%, transparent 62%), linear-gradient(155deg, ${warp}42 0%, ${weft}5c 68%, ${border}72 100%)`
          : `radial-gradient(circle at 50% 30%, ${zari}1a 0%, transparent 62%), linear-gradient(155deg, ${warp}1f 0%, ${weft}2b 68%, ${border}33 100%)`,
      }}
    >
      {/* Calibrated two-thread textile specimen bar */}
      <div
        aria-hidden="true"
        className="h-2 w-full shrink-0 rounded-full border border-white/25"
        style={{
          background: `linear-gradient(90deg, ${warp} 0%, ${weft} 55%, ${zari} 82%, ${border} 100%)`,
        }}
      />

      <div
        className={`flex flex-col items-center gap-2 px-1.5 ${
          compactTopAlign ? "mt-8 mb-auto" : "my-auto py-2"
        }`}
      >
        <div
          aria-hidden="true"
          className="h-10 w-10 rounded-full border border-[#f7df94]/55 shadow-inner"
          style={{
            background: `linear-gradient(135deg, ${warp} 0%, ${weft} 64%, ${zari} 100%)`,
          }}
        />
        <span className={`text-[9px] font-bold uppercase tracking-[0.2em] ${eyebrowTone}`}>
          {failed ? "Portrait Unavailable" : "Archival Weave"}
        </span>
        <p className={`text-sm font-bold leading-snug line-clamp-2 ${textTone}`}>
          {fallbackLabel || shotReq?.productName || alt}
        </p>
        <p className={`text-[11px] leading-snug line-clamp-3 max-w-[210px] ${mutedTone}`}>
          {calmNote}
        </p>
      </div>

      {failed ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setFailedSrc(null);
            setRetryToken((n) => n + 1);
          }}
          className="rounded-full border border-[#b8862f] bg-white/90 px-3.5 py-1 text-[10px] font-semibold text-[#8e1b2c] hover:bg-white cursor-pointer"
        >
          Retry image
        </button>
      ) : (
        <div
          aria-hidden="true"
          className="h-1.5 w-3/4 shrink-0 rounded-full opacity-75"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${zari} 50%, transparent 100%)`,
          }}
        />
      )}
    </div>
  );
}

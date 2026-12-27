"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BRAND } from "@/config/brand";
import { FULL_LOOKS } from "@/content/fullLook";
import { isApprovedMediaPath } from "@/content/shotRequests";
import type { LookPiece } from "@/content/schemas";
import { MediaSlot } from "@/components/MediaSlot";
import { computeDiscount, formatINR } from "@/lib/pricing";
import { resolvePreferredPreloadUrl, versionedMediaUrl } from "@/lib/mediaVersion";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";

/**
 * Signed short-way circular distance across 8 looks
 */
function circularDistance(idx: number, current: number, total: number): number {
  let d = idx - current;
  while (d > total / 2) d -= total;
  while (d < -total / 2) d += total;
  return d;
}

export function FullLookSection() {
  const hydrated = useAtelierHydrated();
  const addToBag = useAtelierStore((s) => s.addToBag);
  const addBundleToBag = useAtelierStore((s) => s.addBundleToBag);
  const toggleWishlist = useAtelierStore((s) => s.toggleWishlist);
  const wishlist = useAtelierStore((s) => s.wishlist);
  const requestedIndex = useAtelierStore((s) => s.fullLookIndex);
  const setRequestedIndex = useAtelierStore((s) => s.setFullLookIndex);

  const [settledIndex, setSettledIndex] = useState(requestedIndex);
  const [useSmallForIndex, setUseSmallForIndex] = useState<number | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [failedLookError, setFailedLookError] = useState<{
    index: number;
    name: string;
  } | null>(null);
  const [focusedPiece, setFocusedPiece] = useState<LookPiece | null>(null);
  const [pinnedPieceId, setPinnedPieceId] = useState<string | null>(null);
  const [blouseSize, setBlouseSize] = useState<"34" | "36" | "38" | "40" | "42">("36");
  const [mobilePieceIndex, setMobilePieceIndex] = useState(0);
  const [pulseId, setPulseId] = useState<string | null>(null);
  const [nearViewport, setNearViewport] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const clearTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const preloadedLooksRef = useRef<Set<string>>(new Set());
  const requestNonceRef = useRef(0);
  const settledIndexRef = useRef(requestedIndex);
  const initialLookIndexRef = useRef(requestedIndex);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNearViewport(true);
          io.disconnect();
        }
      },
      { rootMargin: "450px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    settledIndexRef.current = settledIndex;
  }, [settledIndex]);

  // Pre-decode active, previous, and next look portraits + pieces once section approaches viewport
  useEffect(() => {
    if (
      typeof Image === "undefined" ||
      (!nearViewport && requestedIndex === initialLookIndexRef.current)
    ) {
      return;
    }
    let cancelled = false;
    const total = FULL_LOOKS.length;
    const nearIndices = [
      (requestedIndex - 1 + total) % total,
      requestedIndex,
      (requestedIndex + 1) % total,
    ];
    void (async () => {
      for (const idx of nearIndices) {
        if (cancelled) return;
        const look = FULL_LOOKS[idx];
        if (!look) continue;
        const urls =
          idx === requestedIndex
            ? [look.modelSharpImage, look.modelSoftImage, ...look.pieces.map((p) => p.image)]
            : [look.modelSharpImage, look.modelSoftImage];
        for (const src of urls) {
          if (cancelled) return;
          if (!isApprovedMediaPath(src)) continue;
          const pSrc = await resolvePreferredPreloadUrl(src);
          if (cancelled || preloadedLooksRef.current.has(pSrc)) continue;
          preloadedLooksRef.current.add(pSrc);
          const img = new Image();
          img.src = pSrc;
          void img.decode?.().catch(() => {});
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [requestedIndex, nearViewport]);

  // Synchronize requested look changes cleanly with delayed/failed fallback and stale-request cancellation
  useEffect(() => {
    if (requestedIndex === settledIndexRef.current && retryTick === 0) return;
    const look = FULL_LOOKS[requestedIndex] ?? FULL_LOOKS[0]!;
    const nonce = ++requestNonceRef.current;

    const probeUrl = (url: string): Promise<boolean> =>
      new Promise((resolve) => {
        if (typeof Image === "undefined" || !isApprovedMediaPath(url)) {
          resolve(false);
          return;
        }
        const img = new Image();
        let done = false;
        const finish = (ok: boolean) => {
          if (done) return;
          done = true;
          resolve(ok);
        };
        img.onload = () => finish(img.naturalWidth > 0);
        img.onerror = () => finish(false);
        img.src = versionedMediaUrl(url);
        if (img.complete && img.naturalWidth > 0) finish(true);
      });

    const sharpP = probeUrl(look.modelSharpImage);
    const softP = probeUrl(look.modelSoftImage);

    // Keep decoded small image of the same look when full portrait is slow (>90ms)
    const slowTimer = window.setTimeout(() => {
      void softP.then((softOk) => {
        if (requestNonceRef.current !== nonce || !softOk) return;
        settledIndexRef.current = requestedIndex;
        setSettledIndex(requestedIndex);
        setUseSmallForIndex(requestedIndex);
        setFailedLookError(null);
      });
    }, 90);

    void Promise.all([sharpP, softP]).then(([sharpOk, softOk]) => {
      window.clearTimeout(slowTimer);
      if (requestNonceRef.current !== nonce) return;
      if (sharpOk) {
        settledIndexRef.current = requestedIndex;
        setSettledIndex(requestedIndex);
        setUseSmallForIndex(null);
        setFailedLookError(null);
      } else if (softOk) {
        settledIndexRef.current = requestedIndex;
        setSettledIndex(requestedIndex);
        setUseSmallForIndex(requestedIndex);
        setFailedLookError(null);
      } else {
        console.warn(`[FullLook] Failed to load both portrait resolutions for ${look.id}`);
        setRequestedIndex(settledIndexRef.current);
        setFailedLookError({ index: requestedIndex, name: look.name });
      }
    });

    return () => {
      window.clearTimeout(slowTimer);
    };
  }, [requestedIndex, retryTick, setRequestedIndex]);

  const activeIndex = settledIndex;
  const currentLook = FULL_LOOKS[activeIndex] ?? FULL_LOOKS[0]!;
  const activeFocusPiece =
    (pinnedPieceId ? currentLook.pieces.find((p) => p.id === pinnedPieceId) ?? null : null) ??
    focusedPiece;
  const pricing = computeDiscount(
    currentLook.pieces.map((p) => p.pricePaise),
    BRAND.commerce.bundleDiscountPercent
  );
  const isWishlisted = hydrated && wishlist.some((w) => w.productId === currentLook.id);

  const selectLook = useCallback(
    (nextIdx: number) => {
      setFocusedPiece(null);
      setPinnedPieceId(null);
      setMobilePieceIndex(0);
      setFailedLookError(null);
      if (nextIdx === requestedIndex) {
        setRetryTick((t) => t + 1);
      } else {
        setRequestedIndex(nextIdx);
      }
    },
    [requestedIndex, setRequestedIndex]
  );

  const stepLook = useCallback(
    (delta: number) => {
      const cur = useAtelierStore.getState().fullLookIndex;
      const nextIdx = (cur + delta + FULL_LOOKS.length) % FULL_LOOKS.length;
      selectLook(nextIdx);
    },
    [selectLook]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (pinnedPieceId || focusedPiece)) {
        setPinnedPieceId(null);
        setFocusedPiece(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pinnedPieceId, focusedPiece]);

  const enterPieceFocus = (piece: LookPiece) => {
    if (clearTimerRef.current) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    setFocusedPiece(piece);
  };

  const leavePieceFocus = () => {
    if (pinnedPieceId) return;
    if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    clearTimerRef.current = window.setTimeout(() => {
      setFocusedPiece(null);
    }, 140);
  };

  const handleTogglePinPiece = (piece: LookPiece) => {
    setPinnedPieceId((prev) => (prev === piece.id ? null : piece.id));
    setFocusedPiece((prev) => (pinnedPieceId === piece.id && prev?.id === piece.id ? null : piece));
  };

  const handleAddPiece = (piece: LookPiece) => {
    const needsSize = piece.kind === "blouse";
    addToBag({
      uid: needsSize ? `${piece.id}-sz${blouseSize}` : piece.id,
      productId: piece.id,
      slug: currentLook.id,
      name: piece.name,
      subtitle: `${currentLook.name} · ${piece.kindLabel}${needsSize ? ` (Size ${blouseSize})` : ""}`,
      sectionSource: "Full Look",
      image: piece.image,
      unitPricePaise: piece.pricePaise,
      ...(needsSize ? { size: blouseSize } : {}),
    });
    setPulseId(piece.id);
    window.setTimeout(() => setPulseId(null), 900);
  };

  const handleAddFullLook = () => {
    const groupId = `full-look-${currentLook.id}-sz${blouseSize}`;
    addBundleToBag(
      currentLook.pieces.map((p) => {
        const needsSize = p.kind === "blouse";
        return {
          uid: needsSize
            ? `${currentLook.id}-${p.id}-sz${blouseSize}-bundle`
            : `${currentLook.id}-${p.id}-bundle`,
          productId: p.id,
          slug: currentLook.id,
          name: p.name,
          subtitle: `${currentLook.name} · Full Look (${BRAND.commerce.bundleDiscountPercent}% off)${needsSize ? ` · Size ${blouseSize}` : ""}`,
          sectionSource: "Full Look",
          image: p.image,
          unitPricePaise: p.pricePaise,
          discountPercent: BRAND.commerce.bundleDiscountPercent,
          bundleGroupId: groupId,
          bundleLabel: `${currentLook.name} Full Look`,
          bundleRequiredCount: currentLook.pieces.length,
          ...(needsSize ? { size: blouseSize } : {}),
        };
      }),
      `Added ${currentLook.name} (6 pieces · Blouse ${blouseSize} · ${BRAND.commerce.bundleDiscountPercent}% off)`
    );
    setPulseId("full-look");
    window.setTimeout(() => setPulseId(null), 1100);
  };

  const activeMobilePiece = currentLook.pieces[mobilePieceIndex] ?? currentLook.pieces[0]!;

  // Compute calibrated focal zoom around real 700x1100 portrait bounds without clipping crown or edge wrists
  const zoomStyle: React.CSSProperties = activeFocusPiece
    ? (() => {
        const anchorY = activeFocusPiece.anchor.y * 100;
        const anchorX = activeFocusPiece.anchor.x * 100;
        const effectiveZoom = activeFocusPiece.anchor.zoom;
        const originY =
          activeFocusPiece.kind === "earrings"
            ? Math.max(5.5, anchorY - 4.5)
            : activeFocusPiece.kind === "choker"
            ? Math.max(8.5, anchorY - 6.0)
            : Math.max(8, Math.min(82, anchorY));
        const txPct = Math.max(-12, Math.min(18, (48 - anchorX) * 0.28));
        const tyPct =
          activeFocusPiece.kind === "earrings" || activeFocusPiece.kind === "choker"
            ? 2.0
            : activeFocusPiece.anchor.zoom > 1.7
            ? (24 - Math.min(24, anchorY)) * 0.2
            : 0;
        return {
          transformOrigin: `${anchorX}% ${originY.toFixed(1)}%`,
          transform: `translate3d(${txPct.toFixed(1)}%, ${tyPct.toFixed(1)}%, 0) scale(${effectiveZoom})`,
        };
      })()
    : {
        transformOrigin: "50% 45%",
        transform: "scale(1)",
      };

  return (
    <section
      ref={sectionRef}
      aria-label="Try the full look"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepLook(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          stepLook(1);
        }
      }}
      className="relative z-[2] flex w-full flex-col justify-between overflow-hidden bg-white px-4 pt-16 pb-10 md:px-[var(--gutter)] md:pt-20 md:pb-6 focus:outline-none"
      style={{ height: "var(--section-h)", minHeight: 600 }}
    >
      {/* Desktop Grid: True 62/38 Split Matching Refs 04 & 05 */}
      <div className="mx-auto hidden md:grid w-full max-w-[1680px] flex-1 min-h-0 md:grid-cols-[62fr_38fr] gap-6 items-stretch">
        {/* Left Studio Stage (62%): Floating Top-Left Headline + Full-Height Overlapping Model Lineup */}
        <div
          className="relative flex flex-col justify-end min-h-0 overflow-hidden"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button")) return;
            dragStartRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={(e) => {
            const start = dragStartRef.current;
            dragStartRef.current = null;
            if (!start) return;
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
              stepLook(dx < 0 ? 1 : -1);
            }
          }}
        >
          {/* Header pinned top-left matching ref 04/05 spacing cleanly clear of center face and neighbor heads */}
          <div
            className="pointer-events-none absolute top-0 left-0 z-20 max-w-[290px] 2xl:max-w-[420px] rounded-2xl px-2 pb-2 pt-0"
            style={{
              background: activeFocusPiece
                ? "radial-gradient(closest-side, rgba(255,255,255,0.94) 68%, rgba(255,255,255,0) 100%)"
                : "transparent",
            }}
          >
            <span className="atelier-eyebrow">{BRAND.sectionCopy.fullLook.eyebrow}</span>
            <h2 className="atelier-heading mt-1 text-[clamp(1.85rem,2.75vw,3.75rem)] leading-[0.98]">
              {BRAND.sectionCopy.fullLook.title}{" "}
              <span className="shine-word">{BRAND.sectionCopy.fullLook.lead}</span>
            </h2>
            <p className="mt-1.5 text-sm leading-snug text-[#6f685f]">{BRAND.sectionCopy.fullLook.note}</p>
          </div>

          {/* 8-Woman Depth Lineup: active model centered ~x=600 at ~80% height, tight overlap neighbors */}
          <div className="relative flex-1 min-h-0 flex items-end justify-center overflow-hidden">
            {/* Soft studio floor contact reflection */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-12 bottom-10 h-12 rounded-full"
              style={{
                background:
                  "radial-gradient(ellipse at center, rgba(21,17,13,0.12) 0%, rgba(21,17,13,0) 72%)",
              }}
            />

            {FULL_LOOKS.map((look, idx) => {
              const dist = circularDistance(idx, activeIndex, FULL_LOOKS.length);
              const abs = Math.abs(dist);
              const isCenter = dist === 0;
              if (abs > 3) return null;
              // Do not paint outer distant silhouette cards onto the clean studio floor before their real shoot is approved
              // Resolve strictly by look ID; hold decoded small image if sharp is delayed
              const srcPath =
                isCenter && useSmallForIndex !== idx ? look.modelSharpImage : look.modelSoftImage;
              if (abs >= 2 && !isApprovedMediaPath(srcPath)) return null;

              // Tight overlapping horizon spacing matching 04-try-the-look.jpg
              const txVw = dist === 0 ? 0 : dist * 14.2 - Math.sign(dist) * (abs > 1 ? (abs - 1) * 3.2 : 0);
              const scale = isCenter ? 1 : abs === 1 ? 0.72 : abs === 2 ? 0.54 : 0.4;
              const yShiftPct = isCenter ? 0 : abs * 3.8;
              const opacity = activeFocusPiece
                ? isCenter
                  ? 1
                  : 0
                : isCenter
                ? 1
                : abs === 1
                ? 0.94
                : abs === 2
                ? 0.72
                : 0.36;
              const zIndex = 10 - abs;

              return (
                <button
                  key={look.id}
                  type="button"
                  onClick={() => {
                    if (!isCenter) {
                      selectLook(idx);
                    } else if (activeFocusPiece) {
                      setFocusedPiece(null);
                      setPinnedPieceId(null);
                    }
                  }}
                  aria-label={`View ${look.name}`}
                  className="absolute bottom-11 h-[89%] w-auto max-w-none flex items-end justify-center transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#b8862f]"
                  style={{
                    aspectRatio: "700 / 1100",
                    zIndex,
                    opacity,
                    pointerEvents: activeFocusPiece && !isCenter ? "none" : "auto",
                    transform: isCenter
                      ? zoomStyle.transform
                      : `translate3d(${txVw}vw, ${yShiftPct}%, 0) scale(${scale})`,
                    transformOrigin: isCenter ? zoomStyle.transformOrigin : "50% 95%",
                  }}
                >
                  <MediaSlot
                    src={srcPath}
                    alt={`${look.name} studio look`}
                    viewType="look-model"
                    skuLabel={look.id}
                    fallbackLabel={look.name}
                    weaveNote={look.subtitle}
                    imgClassName="h-full w-full object-contain object-bottom drop-shadow-[0_14px_24px_rgba(21,17,13,0.16)]"
                    className="h-full w-full"
                    loading={nearViewport && (isCenter || abs <= 1) ? "eager" : "lazy"}
                  />
                </button>
              );
            })}
          </div>

          {/* Look Switcher Centered Clearly Above Ticker */}
          <div className="relative z-20 mx-auto mb-1 flex items-center gap-4 rounded-full bg-white/88 px-3 py-1 backdrop-blur-xs">
            <button
              type="button"
              onClick={() => stepLook(-1)}
              aria-label="Previous look"
              className="icon-circle-btn"
            >
              ‹
            </button>
            <div className="min-w-[160px] text-center">
              <p
                data-testid="full-look-name"
                className="text-lg font-extrabold tracking-tight text-[#15110d]"
              >
                {currentLook.name}
              </p>
              <p className="text-xs text-[#6f685f] tabular-nums">
                {activeIndex + 1} of {FULL_LOOKS.length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => stepLook(1)}
              aria-label="Next look"
              className="icon-circle-btn"
            >
              ›
            </button>
          </div>
          {failedLookError && (
            <div
              role="status"
              data-testid="full-look-load-error"
              className="mx-auto mb-1 flex items-center gap-2.5 rounded-full border border-[#8e1b2c]/30 bg-[#faf8f4] px-3.5 py-1 text-xs text-[#15110d]"
            >
              <span>Could not load portrait for {failedLookError.name}.</span>
              <button
                type="button"
                data-testid="full-look-retry-btn"
                onClick={() => selectLook(failedLookError.index)}
                className="font-bold text-[#8e1b2c] underline underline-offset-2 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        {/* Right Column (38%): 6 Generous Studio Product Slots on White + 10% Bundle Bar */}
        <div className="flex flex-col justify-between min-h-0 py-0.5 xl:py-1">
          <div
            className="grid grid-cols-6 gap-x-4 gap-y-1.5 xl:gap-y-2.5 flex-1 min-h-0 content-center"
            onMouseLeave={leavePieceFocus}
            onPointerCancel={leavePieceFocus}
          >
            {currentLook.pieces.map((piece, pIdx) => {
              const isFocused = activeFocusPiece?.id === piece.id;
              const isPinned = pinnedPieceId === piece.id;
              const dimmed = Boolean(activeFocusPiece && !isFocused);
              const colSpan = pIdx < 2 ? "col-span-3" : pIdx < 5 ? "col-span-2" : "col-span-6";
              const slotHeight =
                pIdx === 5
                  ? "h-[9.5vh] min-h-[58px] 2xl:h-28"
                  : pIdx < 2
                  ? "h-[18.5vh] min-h-[108px] 2xl:h-48"
                  : "h-[13.5vh] min-h-[84px] 2xl:h-36";

              return (
                <div
                  key={piece.id}
                  data-testid={`look-piece-${piece.kind}`}
                  onMouseEnter={() => enterPieceFocus(piece)}
                  onFocus={() => enterPieceFocus(piece)}
                  onBlur={leavePieceFocus}
                  className={`${colSpan} flex flex-col justify-between transition-opacity duration-300`}
                >
                  <button
                    type="button"
                    onClick={() => handleTogglePinPiece(piece)}
                    aria-pressed={isPinned}
                    aria-label={`${isPinned ? "Reset" : "Zoom onto"} ${piece.name}`}
                    className={`flex w-full items-center justify-center rounded-xl transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#b8862f] ${slotHeight}`}
                    style={{ opacity: dimmed ? 0.25 : 1 }}
                  >
                    <MediaSlot
                      src={piece.image}
                      alt={piece.name}
                      viewType="look-piece"
                      skuLabel={piece.id}
                      fallbackLabel={piece.name}
                      weaveNote={piece.kindLabel}
                      imgClassName="max-h-full max-w-full object-contain transition-transform duration-300 drop-shadow-[0_10px_18px_rgba(21,17,13,0.1)]"
                      imgStyle={{ transform: isFocused ? "scale(1.06)" : "scale(1)" }}
                      className="h-full w-full"
                      loading={nearViewport ? "eager" : "lazy"}
                    />
                  </button>
                  <div
                    className="mt-1 flex items-end justify-between gap-1 lg:gap-2 transition-opacity duration-300"
                    style={{ opacity: dimmed ? 0.68 : 1 }}
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] lg:text-[13px] font-semibold leading-snug text-[#15110d]">
                        {piece.name}
                      </p>
                      <p className="text-xs font-medium text-[#6f685f]">
                        {formatINR(piece.pricePaise)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddPiece(piece)}
                      aria-label={`Add ${piece.name} to bag`}
                      data-testid={`add-piece-${piece.kind}`}
                      className="icon-circle-btn shrink-0 !w-7 !h-7 lg:!w-9 lg:!h-9 text-xs lg:text-sm"
                    >
                      {pulseId === piece.id ? "✓" : "+"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Complete Look Bundle Total Bar + Blouse Size Selection */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#15110d]/12 pt-2.5">
            <div>
              <div className="flex items-baseline gap-2">
                <span
                  data-testid="full-look-total"
                  className="text-2xl font-extrabold tracking-tight text-[#15110d]"
                >
                  {formatINR(pricing.finalPaise)}
                </span>
                <span className="text-xs text-[#6f685f] line-through">
                  {formatINR(pricing.subtotalPaise)}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#6f685f]">
                <span>Six pieces, {BRAND.commerce.bundleDiscountPercent}% less</span>
                <span aria-hidden="true">·</span>
                <label className="inline-flex items-center gap-1 font-medium text-[#15110d]">
                  <span>Blouse</span>
                  <select
                    value={blouseSize}
                    onChange={(e) =>
                      setBlouseSize(e.target.value as "34" | "36" | "38" | "40" | "42")
                    }
                    aria-label="Fitted blouse size"
                    data-testid="full-look-blouse-size"
                    className="rounded border border-[#15110d]/20 bg-white px-1.5 py-0.5 text-[11px] font-semibold"
                  >
                    {(["34", "36", "38", "40", "42"] as const).map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddFullLook}
                data-testid="add-full-look-btn"
                className="pill-btn pill-btn--kumkum"
              >
                <span>{pulseId === "full-look" ? "Added full look" : "Add full look to bag"}</span>
                <span className="pill-btn__circle">
                  {pulseId === "full-look" ? "✓" : "+"}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  toggleWishlist({
                    productId: currentLook.id,
                    slug: currentLook.pieces[0]!.id,
                    name: `${currentLook.name} Look`,
                    category: "Full Look",
                    pricePaise: pricing.finalPaise,
                    image: currentLook.modelSharpImage,
                  })
                }
                aria-label={`Save ${currentLook.name} to wishlist`}
                aria-pressed={isWishlisted}
                className="icon-circle-btn"
                style={{ color: isWishlisted ? "#8e1b2c" : "#15110d" }}
              >
                {isWishlisted ? "♥" : "♡"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated Mobile Layout (matching ref 15) */}
      <div className="flex md:hidden flex-1 min-h-0 flex-col justify-between gap-2">
        <div className="shrink-0">
          <h2 className="text-2xl font-extrabold tracking-tight">
            {BRAND.sectionCopy.fullLook.title}{" "}
            <span className="shine-word">{BRAND.sectionCopy.fullLook.lead}</span>
          </h2>
        </div>

        <div className="relative flex-1 min-h-0 flex items-end justify-center overflow-hidden">
          {FULL_LOOKS.map((look, idx) => {
            const dist = circularDistance(idx, activeIndex, FULL_LOOKS.length);
            const abs = Math.abs(dist);
            if (abs > 2) return null;
            const isCenter = dist === 0;
            return (
              <div
                key={look.id}
                onClick={() => !isCenter && selectLook(idx)}
                className="absolute bottom-0 h-[94%] flex items-end justify-center transition-all duration-500"
                style={{
                  aspectRatio: "700 / 1100",
                  zIndex: 10 - abs,
                  opacity: activeFocusPiece
                    ? isCenter
                      ? 1
                      : 0
                    : isCenter
                    ? 1
                    : abs === 1
                    ? 0.85
                    : 0.45,
                  pointerEvents: activeFocusPiece && !isCenter ? "none" : "auto",
                  transform: isCenter
                    ? activeFocusPiece
                      ? zoomStyle.transform
                      : "scale(1)"
                    : `translate3d(${dist * 45}vw, ${abs * 5}%, 0) scale(${abs === 1 ? 0.65 : 0.45})`,
                  transformOrigin: isCenter ? zoomStyle.transformOrigin : "50% 95%",
                }}
              >
                <MediaSlot
                  src={
                    isCenter && useSmallForIndex !== idx ? look.modelSharpImage : look.modelSoftImage
                  }
                  alt={look.name}
                  viewType="look-model"
                  skuLabel={look.id}
                  fallbackLabel={look.name}
                  weaveNote={look.subtitle}
                  imgClassName="h-full w-full object-contain object-bottom"
                  className="h-full w-full"
                  loading={nearViewport && (isCenter || abs <= 1) ? "eager" : "lazy"}
                />
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between px-2 shrink-0">
          <button
            type="button"
            onClick={() => stepLook(-1)}
            aria-label="Previous look"
            className="icon-circle-btn !w-10 !h-10 !bg-[#15110d] !text-white"
          >
            ‹
          </button>
          <div className="text-center">
            <p className="text-sm font-extrabold">{currentLook.name}</p>
            <p className="text-[11px] text-[#6f685f]">
              {activeIndex + 1} of {FULL_LOOKS.length}
            </p>
          </div>
          <button
            type="button"
            onClick={() => stepLook(1)}
            aria-label="Next look"
            className="icon-circle-btn !w-10 !h-10"
          >
            ›
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto px-1 py-1 shrink-0">
          {currentLook.pieces.map((p, idx) => {
            const active = idx === mobilePieceIndex;
            return (
              <button
                key={p.id}
                type="button"
                data-testid={`mobile-look-piece-${p.kind}`}
                onClick={() => {
                  setMobilePieceIndex(idx);
                  setFocusedPiece((prev) => (prev?.id === p.id ? null : p));
                }}
                aria-label={`Inspect ${p.name}`}
                aria-pressed={activeFocusPiece?.id === p.id}
                className={`shrink-0 h-12 ${p.kind === "belt" ? "w-20" : "w-12"} rounded-xl border p-1 transition cursor-pointer overflow-hidden`}
                style={{
                  borderColor: active ? "#8e1b2c" : "rgba(21,17,13,0.12)",
                  background: active ? "#faf8f4" : "#ffffff",
                }}
              >
                <MediaSlot
                  src={p.image}
                  alt={p.name}
                  viewType="look-piece"
                  skuLabel={p.id}
                  fallbackLabel={p.kindLabel}
                  weaveNote={p.name}
                  imgClassName="h-full w-full object-contain"
                  className="h-full w-full !p-1 !border-0"
                  loading={nearViewport ? "eager" : "lazy"}
                />
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#15110d]/10 pt-1.5 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#15110d] truncate">
              {activeMobilePiece.name}
            </p>
            <p className="text-[11px] text-[#6f685f]">{formatINR(activeMobilePiece.pricePaise)}</p>
          </div>
          <button
            type="button"
            onClick={() => handleAddPiece(activeMobilePiece)}
            aria-label={`Add ${activeMobilePiece.name}`}
            className="icon-circle-btn !w-9 !h-9 shrink-0"
          >
            +
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#15110d]/10 pt-2 shrink-0">
          <div className="flex items-center gap-2">
            <div>
              <p className="text-base font-extrabold">{formatINR(pricing.finalPaise)}</p>
              <p className="text-[10px] text-[#6f685f] line-through">
                {formatINR(pricing.subtotalPaise)}
              </p>
            </div>
            <select
              value={blouseSize}
              onChange={(e) => setBlouseSize(e.target.value as "34" | "36" | "38" | "40" | "42")}
              aria-label="Mobile blouse size"
              className="rounded border border-[#15110d]/20 bg-white px-1.5 py-1 text-[11px] font-semibold"
            >
              {(["34", "36", "38", "40", "42"] as const).map((sz) => (
                <option key={sz} value={sz}>
                  Sz {sz}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleAddFullLook}
            className="pill-btn pill-btn--kumkum whitespace-nowrap text-[11px] sm:text-xs !py-1.5 !pl-3.5 !pr-1.5 shrink-0"
          >
            <span>Add full look to bag</span>
            <span className="pill-btn__circle !w-7 !h-7">+</span>
          </button>
        </div>
      </div>
    </section>
  );
}

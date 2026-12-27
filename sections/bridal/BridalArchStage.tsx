"use client";

import React, { useEffect, useRef, useState } from "react";
import { BRIDAL_LOOKS } from "@/content/bridal";
import type { BridalLook } from "@/content/schemas";
import { MediaSlot } from "@/components/MediaSlot";
import { resolvePreferredPreloadUrl, versionedAvifUrl, versionedMediaUrl } from "@/lib/mediaVersion";
import { BRIDAL_LAMP_X_DESKTOP } from "./bridalCorridorScene";

// Inner marigold garland fairy-diya coordinates (% relative to Marigold-Arch box 960x1200)
const ARCH_DIYA_POINTS = [
  [18, 80],
  [18.5, 62],
  [19.5, 45],
  [23, 30],
  [30, 19],
  [40, 12],
  [50, 9.5],
  [60, 12],
  [70, 19],
  [77, 30],
  [80.5, 45],
  [81.5, 62],
  [82, 80],
] as const;

// 8 drifting organic marigold petal schedules paired with supplied cutouts petal-01..04
const PETAL_SPRITES = [
  { left: "14%", src: "/media/bridal/petal-01.webp", delay: "0s", dur: "12.5s", size: 20 },
  { left: "26%", src: "/media/bridal/petal-02.webp", delay: "2.4s", dur: "14.2s", size: 18 },
  { left: "38%", src: "/media/bridal/petal-03.webp", delay: "5.1s", dur: "11.8s", size: 21 },
  { left: "47%", src: "/media/bridal/petal-04.webp", delay: "1.2s", dur: "13.4s", size: 17 },
  { left: "56%", src: "/media/bridal/petal-01.webp", delay: "3.9s", dur: "15.0s", size: 20 },
  { left: "66%", src: "/media/bridal/petal-03.webp", delay: "6.4s", dur: "12.9s", size: 19 },
  { left: "76%", src: "/media/bridal/petal-02.webp", delay: "0.7s", dur: "13.8s", size: 19 },
  { left: "86%", src: "/media/bridal/petal-04.webp", delay: "4.5s", dur: "14.6s", size: 18 },
] as const;

export interface BridalArchStageProps {
  activeBride: BridalLook;
  activeLamp: number;
  anyLit: boolean;
  litCount: number;
  revealProgress: number;
  nearViewport?: boolean;
}

/**
 * Central Bridal Sanctum pairing the supplied 960x1200 Marigold Garland Arch with
 * active 960x1440 alpha-matted bridal portraits emerging cleanly from shadow via a
 * whole-portrait opacity cross-dissolve (holding previous decoded portrait until the
 * next finishes decoding) plus a separate non-occluding candlelight spread layer.
 */
export function BridalArchStage({
  activeBride,
  activeLamp,
  anyLit,
  litCount,
  revealProgress,
  nearViewport = false,
}: BridalArchStageProps) {
  const originXPct = BRIDAL_LAMP_X_DESKTOP[activeLamp] ?? 50;
  const archLightScale = anyLit ? Math.min(1.06, 0.74 + litCount * 0.045) : 0.34;

  const [displayedBride, setDisplayedBride] = useState<BridalLook>(activeBride);
  const preloadedRef = useRef<Set<string>>(new Set());
  const requestTokenRef = useRef(0);

  // Pre-decode all 7 bridal portraits once corridor enters near viewport or lamps are lit
  useEffect(() => {
    if (typeof Image === "undefined" || (!nearViewport && !anyLit)) return;
    let cancelled = false;
    const ordered = [
      activeBride,
      ...BRIDAL_LOOKS.filter((look) => look.id !== activeBride.id),
    ];
    void (async () => {
      for (const look of ordered) {
        if (cancelled) return;
        const pUrl = await resolvePreferredPreloadUrl(look.brideImage);
        if (cancelled || preloadedRef.current.has(pUrl)) continue;
        preloadedRef.current.add(pUrl);
        const img = new Image();
        img.src = pUrl;
        void img.decode?.().catch(() => {});
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [nearViewport, anyLit, activeBride]);

  // Hold previous complete portrait until next target portrait finishes decoding
  useEffect(() => {
    if (displayedBride.id === activeBride.id) return;
    const token = ++requestTokenRef.current;
    if (typeof Image === "undefined") {
      const raf = requestAnimationFrame(() => setDisplayedBride(activeBride));
      return () => cancelAnimationFrame(raf);
    }
    let cancelled = false;
    const img = new Image();
    let settled = false;
    const commitIfCurrent = () => {
      if (settled || cancelled || requestTokenRef.current !== token) return;
      settled = true;
      setDisplayedBride(activeBride);
    };
    img.onload = () => {
      void img.decode?.().then(commitIfCurrent).catch(commitIfCurrent);
    };
    img.onerror = commitIfCurrent;
    void resolvePreferredPreloadUrl(activeBride.brideImage).then((pUrl) => {
      if (cancelled) return;
      img.src = pUrl;
      if (img.complete) {
        void img.decode?.().then(commitIfCurrent).catch(commitIfCurrent);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeBride, displayedBride.id]);

  // Expand warm candlelight glow separately from portrait opacity (zero facial clip-path)
  const bloomSizePct = anyLit ? Math.round(45 + revealProgress * 85) : 0;

  return (
    <>
      {/* Genuine Organic Falling Marigold Petals (hidden automatically under prefers-reduced-motion) */}
      {anyLit && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[8] overflow-hidden motion-reduce:hidden"
        >
          {PETAL_SPRITES.map((p, idx) => (
            <picture key={idx} className="contents">
              {versionedAvifUrl(p.src) && (
                <source srcSet={versionedAvifUrl(p.src)!} type="image/avif" />
              )}
              <img
                src={versionedMediaUrl(p.src)}
                alt=""
                loading="lazy"
                decoding="async"
                className="bridal-petal"
                style={{
                  left: p.left,
                  width: p.size,
                  height: p.size,
                  animationDelay: p.delay,
                  animationDuration: p.dur,
                }}
              />
            </picture>
          ))}
        </div>
      )}

      {/* Marigold Garland Arch + Illuminated Seated Bride Centered on Flagstone Threshold */}
      <div className="pointer-events-none absolute inset-0 z-[10] flex items-end justify-center pb-[92px] sm:pb-[102px] md:pt-8 md:pb-[48px]">
        <div
          data-testid="bridal-arch-frame"
          className="relative flex h-[64%] sm:h-[66%] md:h-[85%] aspect-[4/5] max-w-[92vw] items-end justify-center"
        >
          {/* Soft Atmospheric Candlelight Backlight Behind Bride */}
          {anyLit && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[14%] top-[12%] bottom-[16%] -z-10 rounded-full blur-3xl transition-opacity duration-500"
              style={{
                opacity: 0.24 + revealProgress * 0.26,
                background: `radial-gradient(circle at 50% 48%, ${displayedBride.glowHex}99 0%, ${displayedBride.glowHex}33 52%, transparent 78%)`,
              }}
            />
          )}

          {/* Active Seated Bride Portrait inside Archway Opening (whole-portrait dissolve, zero face crop) */}
          <div
            data-testid="bridal-portrait-box"
            className="relative z-10 h-[78%] md:h-[80%] w-[82%] md:w-[86%] flex items-end justify-center transition-[opacity,transform,filter] duration-500 ease-out"
            style={{
              opacity: anyLit ? Math.max(0.96, revealProgress) : 0.16,
              filter: anyLit
                ? `brightness(${0.95 + revealProgress * 0.08}) drop-shadow(0 0 26px ${displayedBride.glowHex}44)`
                : "brightness(0.18) saturate(0.7)",
              transform: anyLit
                ? `translateY(${(1 - revealProgress) * 4}px) scale(${0.992 + revealProgress * 0.008})`
                : "translateY(6px) scale(0.98)",
              maskImage: "linear-gradient(180deg, #000 0%, #000 88%, transparent 100%)",
              WebkitMaskImage: "linear-gradient(180deg, #000 0%, #000 88%, transparent 100%)",
            }}
          >
            <MediaSlot
              key={displayedBride.id}
              src={displayedBride.brideImage}
              alt={
                anyLit
                  ? `${displayedBride.name} bride portrait`
                  : "Bride seated inside shadowy mandapa archway awaiting lamplight"
              }
              material={displayedBride.material}
              skuLabel={displayedBride.productId}
              fallbackLabel={displayedBride.name}
              weaveNote={displayedBride.subtitle}
              viewType="bridal-portrait"
              dark
              loading={nearViewport || anyLit ? "eager" : "lazy"}
              fetchPriority={nearViewport || anyLit ? "high" : undefined}
              imgClassName="h-full w-auto max-w-full object-contain object-bottom"
            />
          </div>

          {/* Separate Warm Light Wash Spread From Newly Ignited Lamp (non-occluding additive sheen) */}
          {anyLit && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[15] mix-blend-screen transition-opacity duration-500"
              style={{
                opacity: Math.max(0.14, 0.34 - revealProgress * 0.18),
                background: `radial-gradient(${bloomSizePct}% ${bloomSizePct}% at ${originXPct}% 90%, rgba(255, 206, 118, 0.42) 0%, rgba(255, 168, 66, 0.14) 48%, transparent 78%)`,
              }}
            />
          )}

          {/* Foreground Real Marigold Arch Garland with Warm Inner Fairy Diyas */}
          <div
            className="pointer-events-none absolute inset-0 z-20 flex items-end justify-center transition-[filter] duration-500"
            style={{ filter: `brightness(${archLightScale})` }}
          >
            <picture className="contents">
              {versionedAvifUrl("/media/bridal/marigold-arch.webp") && (
                <source
                  srcSet={versionedAvifUrl("/media/bridal/marigold-arch.webp")!}
                  type="image/avif"
                />
              )}
              <img
                src={versionedMediaUrl("/media/bridal/marigold-arch.webp")}
                alt=""
                aria-hidden="true"
                loading={nearViewport || anyLit ? "eager" : "lazy"}
                decoding="async"
                className="h-full w-full object-contain object-bottom"
              />
            </picture>

            {anyLit &&
              ARCH_DIYA_POINTS.map(([leftPct, topPct], dIdx) => (
                <span
                  key={dIdx}
                  aria-hidden="true"
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                >
                  <span
                    className="block h-2.5 w-2.5 rounded-full blur-[2px]"
                    style={{ background: "rgba(255, 206, 108, 0.65)" }}
                  />
                  <span
                    className="absolute left-1/2 top-1/2 h-2 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{
                      background: "radial-gradient(circle at 50% 65%, #fffce8 0%, #ffb742 70%, transparent 100%)",
                    }}
                  />
                </span>
              ))}
          </div>
        </div>
      </div>
    </>
  );
}

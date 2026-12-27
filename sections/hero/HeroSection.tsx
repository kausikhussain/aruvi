"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BRAND } from "@/config/brand";
import { HERO_SILKS } from "@/content/hero";
import { isApprovedMediaPath } from "@/content/shotRequests";
import { MediaSlot } from "@/components/MediaSlot";
import { formatINR } from "@/lib/pricing";
import { resolvePreferredPreloadUrl, versionedMediaUrl } from "@/lib/mediaVersion";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";
import type { HeroSceneController } from "./heroScene";

export interface HeroSectionProps {
  onHeroReady?: () => void;
}

interface WipeVisualState {
  leftIdx: number;
  rightIdx: number;
  baseIdx: number;
  targetIdx: number;
  foldX: number; // 0..1 across viewport width
  dir: "ltr" | "rtl";
  active: boolean;
}

export function HeroSection({ onHeroReady }: HeroSectionProps) {
  const hydrated = useAtelierHydrated();
  const activeIndex = useAtelierStore((s) => s.heroSilkIndex);
  const globalPaused = useAtelierStore((s) => s.globalPaused);
  const setHeroSilkIndex = useAtelierStore((s) => s.setHeroSilkIndex);
  const setFullLookIndex = useAtelierStore((s) => s.setFullLookIndex);
  const setRailCategory = useAtelierStore((s) => s.setRailCategory);
  const setGlobalPaused = useAtelierStore((s) => s.setGlobalPaused);
  const saveOriginState = useAtelierStore((s) => s.saveOriginState);
  const addToBag = useAtelierStore((s) => s.addToBag);
  const toggleWishlist = useAtelierStore((s) => s.toggleWishlist);
  const wishlist = useAtelierStore((s) => s.wishlist);

  const [wipeState, setWipeState] = useState<WipeVisualState>({
    leftIdx: activeIndex,
    rightIdx: activeIndex,
    baseIdx: activeIndex,
    targetIdx: activeIndex,
    foldX: 0,
    dir: "rtl",
    active: false,
  });
  const [userInteracted, setUserInteracted] = useState(false);
  const [webglActive, setWebglActive] = useState(false);
  const [addedPulse, setAddedPulse] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const sceneCtrlRef = useRef<HeroSceneController | null>(null);
  const foldAnimRef = useRef<number>(0);
  const preloadedRef = useRef<Set<string>>(new Set());

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastT: number;
    vx: number;
    axis: "none" | "x" | "y";
    baseIdx: number;
    targetIdx: number;
    dir: "ltr" | "rtl";
    foldX: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastT: 0,
    vx: 0,
    axis: "none",
    baseIdx: activeIndex,
    targetIdx: activeIndex,
    dir: "rtl",
    foldX: 1,
  });

  const currentSilk = HERO_SILKS[activeIndex] ?? HERO_SILKS[1]!;
  const leftSilk = HERO_SILKS[wipeState.active ? wipeState.leftIdx : activeIndex] ?? currentSilk;
  const rightSilk = HERO_SILKS[wipeState.active ? wipeState.rightIdx : activeIndex] ?? currentSilk;
  const isWishlisted = hydrated && wishlist.some((w) => w.productId === currentSilk.productId);

  // Pre-decode adjacent hero silks after initial LCP paint completes so first frame isn't starved
  useEffect(() => {
    if (typeof Image === "undefined") return;
    let cancelled = false;
    const prevIdx = (activeIndex - 1 + HERO_SILKS.length) % HERO_SILKS.length;
    const nextIdx = (activeIndex + 1) % HERO_SILKS.length;
    const nearIndices = [nextIdx, prevIdx];
    const farIndices = HERO_SILKS.map((_, idx) => idx).filter(
      (idx) => idx !== activeIndex && idx !== nextIdx && idx !== prevIdx
    );

    const preloadIndices = async (indices: number[]) => {
      for (const idx of indices) {
        if (cancelled) return;
        const url = HERO_SILKS[idx]?.modelImage;
        if (!url || !isApprovedMediaPath(url)) continue;
        const pUrl = await resolvePreferredPreloadUrl(url);
        if (cancelled || preloadedRef.current.has(pUrl)) continue;
        preloadedRef.current.add(pUrl);
        const img = new Image();
        img.src = pUrl;
        void img.decode?.().catch(() => {});
      }
    };

    const nearTimer = window.setTimeout(
      () => void preloadIndices(nearIndices),
      userInteracted ? 60 : 1500
    );
    const farTimer = window.setTimeout(
      () => void preloadIndices(farIndices),
      userInteracted ? 350 : 4200
    );
    return () => {
      cancelled = true;
      window.clearTimeout(nearTimer);
      window.clearTimeout(farTimer);
    };
  }, [activeIndex, userInteracted]);

  useEffect(() => {
    onHeroReady?.();
  }, [onHeroReady]);

  // Keep WebGL silk scene uniforms synchronized with React wipe state and pause flag
  useEffect(() => {
    if (wipeState.active) {
      sceneCtrlRef.current?.updateUniforms(
        wipeState.leftIdx,
        wipeState.rightIdx,
        wipeState.foldX,
        true
      );
    } else {
      sceneCtrlRef.current?.updateUniforms(activeIndex, activeIndex, 0, false);
    }
  }, [activeIndex, wipeState]);

  useEffect(() => {
    sceneCtrlRef.current?.setPaused(globalPaused);
  }, [globalPaused]);

  const animateWipe = useCallback(
    (params: {
      baseIdx: number;
      targetIdx: number;
      dir: "ltr" | "rtl";
      fromFoldX: number;
      toFoldX: number;
      commitTarget: boolean;
    }) => {
      cancelAnimationFrame(foldAnimRef.current);
      const leftIdx = params.dir === "ltr" ? params.targetIdx : params.baseIdx;
      const rightIdx = params.dir === "ltr" ? params.baseIdx : params.targetIdx;

      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        if (params.commitTarget) {
          setHeroSilkIndex(params.targetIdx);
        }
        setWipeState({
          leftIdx: params.commitTarget ? params.targetIdx : params.baseIdx,
          rightIdx: params.commitTarget ? params.targetIdx : params.baseIdx,
          baseIdx: params.commitTarget ? params.targetIdx : params.baseIdx,
          targetIdx: params.commitTarget ? params.targetIdx : params.baseIdx,
          foldX: 0,
          dir: params.dir,
          active: false,
        });
        return;
      }

      if (params.commitTarget) {
        setHeroSilkIndex(params.targetIdx);
      }

      const t0 = performance.now();
      const dist = Math.abs(params.toFoldX - params.fromFoldX);
      const duration = Math.max(240, Math.round(620 * Math.max(0.35, dist)));

      const step = (now: number) => {
        const raw = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(1 - raw, 3);
        const foldX = params.fromFoldX + (params.toFoldX - params.fromFoldX) * eased;

        setWipeState({
          leftIdx,
          rightIdx,
          baseIdx: params.baseIdx,
          targetIdx: params.targetIdx,
          foldX,
          dir: params.dir,
          active: raw < 1,
        });

        if (raw < 1) {
          foldAnimRef.current = requestAnimationFrame(step);
        }
      };
      foldAnimRef.current = requestAnimationFrame(step);
    },
    [setHeroSilkIndex]
  );

  const selectSilk = useCallback(
    (rawIdx: number) => {
      setUserInteracted(true);
      const safeTarget = ((rawIdx % HERO_SILKS.length) + HERO_SILKS.length) % HERO_SILKS.length;
      const cur = useAtelierStore.getState().heroSilkIndex;
      if (safeTarget === cur && !wipeState.active) return;

      // Choose directional fold motion matching index movement
      const dir: "ltr" | "rtl" = safeTarget > cur || (cur === HERO_SILKS.length - 1 && safeTarget === 0) ? "rtl" : "ltr";
      animateWipe({
        baseIdx: cur,
        targetIdx: safeTarget,
        dir,
        fromFoldX: dir === "rtl" ? 0.96 : 0.04,
        toFoldX: dir === "rtl" ? 0.0 : 1.0,
        commitTarget: true,
      });
    },
    [animateWipe, wipeState.active]
  );

  // Auto-tour all 8 silks at most once while visible until visitor touches or pauses
  const touredCountRef = useRef(0);
  useEffect(() => {
    if (userInteracted || globalPaused) return;
    let timer = 0;
    const startDelay = window.setTimeout(() => {
      timer = window.setInterval(() => {
        if (document.visibilityState === "hidden") return;
        const el = sectionRef.current;
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.bottom < 0 || r.top > window.innerHeight) return;
        }
        const cur = useAtelierStore.getState().heroSilkIndex;
        const next = (cur + 1) % HERO_SILKS.length;
        touredCountRef.current += 1;
        animateWipe({
          baseIdx: cur,
          targetIdx: next,
          dir: "rtl",
          fromFoldX: 0.96,
          toFoldX: 0.0,
          commitTarget: true,
        });
        if (touredCountRef.current >= HERO_SILKS.length - 1) {
          setUserInteracted(true);
        }
      }, 4800);
    }, 5200);
    return () => {
      window.clearTimeout(startDelay);
      window.clearInterval(timer);
    };
  }, [animateWipe, userInteracted, globalPaused]);

  // Mount lazy Three.js cloth scene controller
  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl) return;
    let cancelled = false;

    import("./heroScene")
      .then(({ mountHeroSharedScene }) => {
        if (cancelled) return;
        sceneCtrlRef.current = mountHeroSharedScene({
          sectionEl,
          initialIndex: useAtelierStore.getState().heroSilkIndex,
          initialPaused: useAtelierStore.getState().globalPaused,
          onWebGLState: setWebglActive,
          onPointerDrift: () => {},
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      cancelAnimationFrame(foldAnimRef.current);
      sceneCtrlRef.current?.dispose();
      sceneCtrlRef.current = null;
    };
  }, []);

  // Reversible half-drag & velocity-aware scrub across both fabrics and both portraits
  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    cancelAnimationFrame(foldAnimRef.current);
    const cur = useAtelierStore.getState().heroSilkIndex;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastT: performance.now(),
      vx: 0,
      axis: "none",
      baseIdx: cur,
      targetIdx: cur,
      dir: "rtl",
      foldX: 1,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (drag.axis === "none") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    }
    if (drag.axis !== "x") return;

    setUserInteracted(true);
    const now = performance.now();
    const dt = Math.max(8, now - drag.lastT);
    drag.vx = ((e.clientX - drag.lastX) / dt) * 1000;
    drag.lastX = e.clientX;
    drag.lastT = now;

    const width = sectionRef.current?.clientWidth || 1200;
    const dir: "ltr" | "rtl" = dx < 0 ? "rtl" : "ltr";
    const stepDir = dir === "rtl" ? 1 : -1;
    const targetIdx = (drag.baseIdx + stepDir + HERO_SILKS.length) % HERO_SILKS.length;

    // Map drag directly across width (dragging ~50% width places seam dead-center at 0.50!)
    const travelRatio = Math.min(0.96, Math.max(0.04, Math.abs(dx) / (width * 0.5)));
    const foldX = dir === "rtl" ? 1 - travelRatio : travelRatio;

    drag.dir = dir;
    drag.targetIdx = targetIdx;
    drag.foldX = foldX;

    const leftIdx = dir === "ltr" ? targetIdx : drag.baseIdx;
    const rightIdx = dir === "ltr" ? drag.baseIdx : targetIdx;

    setWipeState({
      leftIdx,
      rightIdx,
      baseIdx: drag.baseIdx,
      targetIdx,
      foldX,
      dir,
      active: true,
    });
  };

  const onPointerUp = () => {
    const drag = dragRef.current;
    if (!drag.active) return;
    drag.active = false;
    if (drag.axis !== "x") return;

    const travelled = drag.dir === "rtl" ? 1 - drag.foldX : drag.foldX;
    const flingForward =
      (drag.dir === "rtl" && drag.vx < -380) || (drag.dir === "ltr" && drag.vx > 380);
    const commitTarget = travelled > 0.36 || flingForward;

    if (commitTarget) {
      animateWipe({
        baseIdx: drag.baseIdx,
        targetIdx: drag.targetIdx,
        dir: drag.dir,
        fromFoldX: drag.foldX,
        toFoldX: drag.dir === "rtl" ? 0.0 : 1.0,
        commitTarget: true,
      });
    } else {
      // Cancelled swipe gracefully restores previous silk & product metadata
      animateWipe({
        baseIdx: drag.baseIdx,
        targetIdx: drag.targetIdx,
        dir: drag.dir,
        fromFoldX: drag.foldX,
        toFoldX: drag.dir === "rtl" ? 1.0 : 0.0,
        commitTarget: false,
      });
    }
  };

  const handleAddHero = () => {
    if (wipeState.active) return;
    setUserInteracted(true);
    const commitSilk = HERO_SILKS[useAtelierStore.getState().heroSilkIndex] ?? currentSilk;
    addToBag({
      uid: commitSilk.productId,
      productId: commitSilk.productId,
      slug: commitSilk.slug,
      name: commitSilk.name,
      subtitle: commitSilk.weaveLine,
      sectionSource: "Hero",
      image: commitSilk.modelImage,
      unitPricePaise: commitSilk.pricePaise,
    });
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1200);
  };

  const handleToggleWishlist = () => {
    setUserInteracted(true);
    toggleWishlist({
      productId: currentSilk.productId,
      slug: currentSilk.slug,
      name: currentSilk.name,
      category: currentSilk.weaveLine,
      pricePaise: currentSilk.pricePaise,
      image: currentSilk.modelImage,
    });
  };

  const foldPct = Math.round(wipeState.foldX * 1000) / 10;
  // Metadata shows the side occupying >=50% across the fold during wipe, or committed activeIndex at rest
  const displayedSilk = wipeState.active
    ? HERO_SILKS[
        (wipeState.dir === "rtl" ? 1 - wipeState.foldX : wipeState.foldX) >= 0.5
          ? wipeState.targetIdx
          : wipeState.baseIdx
      ] ?? currentSilk
    : currentSilk;

  return (
    <section
      id="hero"
      ref={sectionRef}
      aria-label="Hero — Hanging silk saree showcase"
      data-testid="hero-drag-surface"
      data-webgl-active={webglActive ? "true" : "false"}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          selectSilk(activeIndex + 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          selectSilk(activeIndex - 1);
        }
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="relative z-[2] w-full overflow-hidden select-none focus:outline-none"
      style={{
        height: "var(--section-h)",
        minHeight: 580,
        touchAction: "pan-y pinch-zoom",
        background: webglActive
          ? "transparent"
          : `linear-gradient(125deg, ${displayedSilk.material.warpHex} 0%, ${displayedSilk.material.weftHex} 60%, ${displayedSilk.material.borderHex} 100%)`,
      }}
    >
      {/* Single coherent accessible H1 in reading order */}
      <h1 className="sr-only">{BRAND.sectionCopy.hero.srTitle}</h1>

      {/* Non-WebGL CSS Silk & Split Stitched Headline Fallback (hidden cleanly once WebGL takes over) */}
      {!webglActive && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 28% 35%, ${displayedSilk.material.warpHex} 0%, ${displayedSilk.material.weftHex} 72%, ${displayedSilk.material.borderHex} 100%)`,
            }}
          >
            <div
              className="absolute inset-0 opacity-45"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(0,0,0,0.28) 0%, rgba(255,255,255,0.12) 11%, rgba(0,0,0,0.22) 24%)",
              }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-[14%]"
              style={{
                backgroundImage: `url('${versionedMediaUrl("/media/textures/zari-border.webp")}')`,
                backgroundSize: "auto 100%",
                backgroundRepeat: "repeat-x",
              }}
            />
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 mx-auto flex flex-col justify-start md:justify-center px-5 md:px-[var(--gutter)] pt-16 md:pt-0"
          >
            <div className="hidden md:flex items-center justify-between gap-8 w-full max-w-[1680px] mx-auto">
              <p className="hero-stitched-type text-left">
                {BRAND.sectionCopy.hero.leftTop}
                <br />
                <span>{BRAND.sectionCopy.hero.leftBottom}</span>
              </p>
              <p className="hero-stitched-type text-left">
                {BRAND.sectionCopy.hero.rightTop}
                <br />
                <span>{BRAND.sectionCopy.hero.rightBottom}</span>
              </p>
            </div>
            <div className="flex md:hidden items-start justify-between gap-4 pt-3">
              <p className="hero-stitched-type-sm text-left">
                {BRAND.sectionCopy.hero.leftTop}
                <br />
                {BRAND.sectionCopy.hero.leftBottom}
              </p>
              <p className="hero-stitched-type-sm text-right">
                {BRAND.sectionCopy.hero.rightTop}
                <br />
                {BRAND.sectionCopy.hero.rightBottom}
              </p>
            </div>
          </div>
        </>
      )}

      {/* Continuous Raised Fold Seam Line synchronizing BOTH fabrics + BOTH portraits */}
      {wipeState.active && (
        <div
          aria-hidden="true"
          data-testid="hero-fold-seam"
          data-fold-x={wipeState.foldX.toFixed(3)}
          className="pointer-events-none absolute inset-y-0 z-20 w-12 -translate-x-1/2"
          style={{
            left: `${foldPct}%`,
            background:
              "linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(16,4,10,0.52) 44%, rgba(255,238,188,0.42) 52%, rgba(16,4,10,0.45) 60%, rgba(0,0,0,0) 100%)",
          }}
        />
      )}

      {/* Centered Full-Length Portrait(s): Full-Width Clipped Wrappers when Approved, Off-Seam Slate when Unshot */}
      {wipeState.active ? (
        <>
          <div
            data-testid="hero-portrait-left"
            className="pointer-events-none absolute inset-0 z-15 flex items-end justify-center"
            style={{ clipPath: `inset(0 ${(100 - foldPct).toFixed(2)}% 0 0)` }}
          >
            {isApprovedMediaPath(leftSilk.modelImage) ? (
              <MediaSlot
                src={leftSilk.modelImage}
                alt={`${leftSilk.name} portrait`}
                material={leftSilk.material}
                skuLabel={leftSilk.productId}
                fallbackLabel={leftSilk.name}
                viewType="hero"
                loading="eager"
                dark
                className="h-[68%] w-[260px] sm:w-[320px] self-center"
                imgClassName="h-[74%] sm:h-[82%] md:h-[90%] w-auto max-w-none object-contain object-bottom drop-shadow-[0_22px_36px_rgba(12,5,8,0.42)]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-start pl-[8vw] md:pl-[18vw]">
                <MediaSlot
                  src={leftSilk.modelImage}
                  alt={`${leftSilk.name} portrait`}
                  material={leftSilk.material}
                  skuLabel={leftSilk.productId}
                  fallbackLabel={leftSilk.name}
                  viewType="hero"
                  loading="eager"
                  dark
                  className="h-auto min-h-[150px] w-[220px] sm:w-[250px] shadow-xl backdrop-blur-xs"
                />
              </div>
            )}
          </div>
          <div
            data-testid="hero-portrait-right"
            className="pointer-events-none absolute inset-0 z-15 flex items-end justify-center"
            style={{ clipPath: `inset(0 0 0 ${foldPct.toFixed(2)}%)` }}
          >
            {isApprovedMediaPath(rightSilk.modelImage) ? (
              <MediaSlot
                src={rightSilk.modelImage}
                alt={`${rightSilk.name} portrait`}
                material={rightSilk.material}
                skuLabel={rightSilk.productId}
                fallbackLabel={rightSilk.name}
                viewType="hero"
                loading="eager"
                dark
                className="h-[68%] w-[260px] sm:w-[320px] self-center"
                imgClassName="h-[74%] sm:h-[82%] md:h-[90%] w-auto max-w-none object-contain object-bottom drop-shadow-[0_22px_36px_rgba(12,5,8,0.42)]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-end pr-[8vw] md:pr-[16vw]">
                <MediaSlot
                  src={rightSilk.modelImage}
                  alt={`${rightSilk.name} portrait`}
                  material={rightSilk.material}
                  skuLabel={rightSilk.productId}
                  fallbackLabel={rightSilk.name}
                  viewType="hero"
                  loading="eager"
                  dark
                  className="h-auto min-h-[150px] w-[220px] sm:w-[250px] shadow-xl backdrop-blur-xs"
                />
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="pointer-events-none absolute inset-0 z-15 flex items-end justify-center">
          <MediaSlot
            src={currentSilk.modelImage}
            alt={`${currentSilk.name} worn by model`}
            material={currentSilk.material}
            skuLabel={currentSilk.productId}
            fallbackLabel={currentSilk.name}
            viewType="hero"
            loading="eager"
            fetchPriority="high"
            dark
            className="h-[74%] sm:h-[82%] md:h-[90%] aspect-[2/3] w-auto self-center shadow-2xl"
            imgClassName="h-[74%] sm:h-[82%] md:h-[90%] w-auto max-w-none object-contain object-bottom drop-shadow-[0_22px_36px_rgba(12,5,8,0.42)]"
          />
        </div>
      )}

      {/* Mobile Right-Hand Vertical Swatch Column matching 15 left */}
      <div
        className="absolute right-3 top-1/2 -translate-y-1/2 z-30 flex md:hidden flex-col gap-1.5"
        role="group"
        aria-label="Select hero silk"
      >
        {HERO_SILKS.map((silk, idx) => {
          const selected = idx === activeIndex;
          return (
            <button
              key={silk.id}
              type="button"
              onClick={() => selectSilk(idx)}
              aria-label={`Select ${silk.name}`}
              aria-pressed={selected}
              className="relative h-9 w-9 rounded-full border-2 transition cursor-pointer"
              style={{
                borderColor: selected ? "#ffffff" : "rgba(255,255,255,0.48)",
                boxShadow: selected ? "0 0 0 2px rgba(142,27,44,0.85), 0 0 0 4px #ffffff" : "none",
                transform: selected ? "scale(1.1)" : "scale(1)",
                background: `linear-gradient(180deg, ${silk.swatchPrimary} 0%, ${silk.swatchSecondary} 72%, ${silk.swatchAccent} 73%, ${silk.swatchAccent} 100%)`,
              }}
            />
          );
        })}
      </div>

      {/* Foreground Controls Row (with soft edge scrim keeping light silks like Chandrika Ivory crisp) */}
      <div
        className="relative z-30 flex h-full flex-col justify-end px-4 pb-4 md:px-[var(--gutter)] md:pb-6 pointer-events-none"
        style={{
          background:
            "linear-gradient(180deg, rgba(18,7,10,0) 64%, rgba(18,7,10,0.42) 100%)",
        }}
      >
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 md:gap-8 w-full max-w-[1680px] mx-auto">
          <div className="order-2 md:order-1 flex flex-col gap-3 max-w-md pointer-events-auto">
            <p className="hidden md:block text-sm md:text-[15px] leading-relaxed text-[#fff8ee]/95 drop-shadow-[0_2px_8px_rgba(12,4,8,0.85)]">
              {BRAND.sectionCopy.hero.note}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href="#full-look"
                onClick={() => {
                  if (currentSilk.linkedLookIndex !== undefined) {
                    setFullLookIndex(currentSilk.linkedLookIndex);
                  }
                }}
                className="pill-btn pill-btn--kumkum"
              >
                <span>Try the look</span>
                <span className="pill-btn__circle">↗</span>
              </a>
              <a
                href="#rail"
                onClick={() => {
                  if (currentSilk.linkedRailCategory) {
                    setRailCategory(currentSilk.linkedRailCategory);
                  }
                }}
                className="pill-btn pill-btn--paper"
              >
                <span>Browse the rack</span>
                <span className="pill-btn__circle">↗</span>
              </a>
            </div>
          </div>

          <div className="order-1 md:order-2 flex flex-col items-start md:items-end gap-2.5 pointer-events-auto">
            <div
              className="hidden md:flex items-center gap-2"
              role="group"
              aria-label="Hero silk palette"
            >
              <button
                type="button"
                onClick={() => setGlobalPaused(!globalPaused)}
                aria-label={globalPaused ? "Resume silk tour" : "Pause silk tour"}
                aria-pressed={globalPaused}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/25 text-xs text-white/90 hover:bg-black/45 focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
              >
                {globalPaused ? "▶" : "❚❚"}
              </button>
              <button
                type="button"
                onClick={() => selectSilk(activeIndex - 1)}
                aria-label="Previous hero silk"
                data-testid="hero-prev-btn"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white/90 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
              >
                ‹
              </button>
              {HERO_SILKS.map((silk, idx) => {
                const selected = idx === activeIndex;
                return (
                  <button
                    key={silk.id}
                    type="button"
                    onClick={() => selectSilk(idx)}
                    aria-label={`Select ${silk.name}`}
                    aria-pressed={selected}
                    data-testid={`hero-swatch-${idx}`}
                    className="h-10 w-10 rounded-full border-2 transition cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                    style={{
                      borderColor: selected ? "#ffffff" : "rgba(255,255,255,0.45)",
                      transform: selected ? "scale(1.14)" : "scale(1)",
                      boxShadow: selected
                        ? "0 0 0 2px #5b1220, 0 0 0 4px #ffffff, 0 8px 18px rgba(0,0,0,0.42)"
                        : "none",
                      background: `linear-gradient(180deg, ${silk.swatchPrimary} 0%, ${silk.swatchSecondary} 72%, ${silk.swatchAccent} 74%, ${silk.swatchSecondary} 100%)`,
                    }}
                  />
                );
              })}
              <button
                type="button"
                onClick={() => selectSilk(activeIndex + 1)}
                aria-label="Next hero silk"
                data-testid="hero-next-btn"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white/90 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
              >
                ›
              </button>
            </div>

            <div className="flex w-full md:w-auto items-end justify-between md:flex-col md:items-end gap-2">
              <div className="md:text-right text-white drop-shadow-[0_2px_12px_rgba(12,4,8,0.88)]">
                <Link
                  href={`/sarees/${displayedSilk.slug}`}
                  data-testid="hero-silk-name"
                  onClick={() =>
                    saveOriginState({
                      sectionId: "hero",
                      scrollY: window.scrollY,
                      heroSilkIndex: activeIndex,
                    })
                  }
                  className="text-xl sm:text-2xl md:text-[30px] font-extrabold tracking-tight hover:text-[#e2b65c] transition-colors"
                >
                  {displayedSilk.name}
                </Link>
                <p className="text-xs sm:text-sm text-white/88">
                  {displayedSilk.weaveLine} &nbsp;
                  <strong className="font-bold text-white" data-testid="hero-silk-price">
                    {formatINR(displayedSilk.pricePaise)}
                  </strong>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  aria-label={
                    isWishlisted
                      ? `Remove ${currentSilk.name} from wishlist`
                      : `Save ${currentSilk.name} to wishlist`
                  }
                  aria-pressed={isWishlisted}
                  className="icon-circle-btn"
                  style={{ color: isWishlisted ? "#8e1b2c" : "#15110d" }}
                >
                  {isWishlisted ? "♥" : "♡"}
                </button>
                <button
                  type="button"
                  onClick={handleAddHero}
                  disabled={wipeState.active}
                  data-testid="hero-add-btn"
                  className="pill-btn pill-btn--paper whitespace-nowrap disabled:opacity-60"
                >
                  <span>{addedPulse ? "Added" : "Add to bag"}</span>
                  <span className="pill-btn__circle">{addedPulse ? "✓" : "+"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

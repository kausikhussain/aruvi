"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BRAND } from "@/config/brand";
import { BRIDAL_LOOKS } from "@/content/bridal";
import { isApprovedMediaPath } from "@/content/shotRequests";
import { formatINR } from "@/lib/pricing";
import { versionedAvifUrl, versionedMediaUrl } from "@/lib/mediaVersion";
import { stageCoordinator } from "@/engine/stage";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";
import {
  BRIDAL_LAMP_X_DESKTOP,
  BRIDAL_LAMP_X_MOBILE,
  createBridalCorridorScene,
} from "./bridalCorridorScene";
import { BridalArchStage } from "./BridalArchStage";
import { BridalLampRow } from "./BridalLampRow";

export function BridalCorridorSection() {
  const hydrated = useAtelierHydrated();
  const addToBag = useAtelierStore((s) => s.addToBag);
  const toggleWishlist = useAtelierStore((s) => s.toggleWishlist);
  const wishlist = useAtelierStore((s) => s.wishlist);

  const [litLamps, setLitLamps] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ]);
  const [activeLamp, setActiveLamp] = useState<number>(3);
  const [anyLit, setAnyLit] = useState(false);
  const [flamePos, setFlamePos] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.62 });
  const [pointerInside, setPointerInside] = useState(false);
  const [webglActive, setWebglActive] = useState(false);
  const [addedPulse, setAddedPulse] = useState(false);
  const [revealProgress, setRevealProgress] = useState(0);
  const [nearViewport, setNearViewport] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);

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
      { rootMargin: "1100px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const sceneHandleRef = useRef<ReturnType<typeof createBridalCorridorScene> | null>(null);
  const flameStateRef = useRef<{
    lit: boolean[];
    active: number;
    flame: { x: number; y: number };
    inside: boolean;
  }>({
    lit: litLamps,
    active: 3,
    flame: { x: 0.5, y: 0.62 },
    inside: false,
  });

  const litCount = litLamps.filter(Boolean).length;
  const activeBride = BRIDAL_LOOKS[activeLamp] ?? BRIDAL_LOOKS[3]!;
  const isWishlisted =
    hydrated && wishlist.some((w) => w.productId === activeBride.productId);

  const syncLightScene = (
    nextLit: boolean[],
    nextActive: number,
    nextFlame: { x: number; y: number },
    nextInside: boolean
  ) => {
    flameStateRef.current = {
      lit: nextLit,
      active: nextActive,
      flame: nextFlame,
      inside: nextInside,
    };
    sceneHandleRef.current?.updateLights(nextLit, nextActive, nextFlame, nextInside);
  };

  const igniteLamp = (idx: number) => {
    const nextLit = litLamps[idx]
      ? litLamps
      : litLamps.map((v, i) => (i === idx ? true : v));
    setAnyLit(true);
    setActiveLamp(idx);
    setRevealProgress(0.38);
    if (nextLit !== litLamps) setLitLamps(nextLit);
    syncLightScene(nextLit, idx, flameStateRef.current.flame, flameStateRef.current.inside);
  };

  // Water-like radial spread reveal each time a lamp is lit or focused
  useEffect(() => {
    if (!anyLit) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const raf = requestAnimationFrame(() => setRevealProgress(1));
      return () => cancelAnimationFrame(raf);
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 380);
      setRevealProgress(0.38 + 0.62 * (1 - Math.pow(1 - p, 2.4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [activeLamp, anyLit]);

  // Unified 8-light pre-dawn sandstone corridor shader on shared StageCoordinator canvas
  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl || !stageCoordinator.isWebGLAllowed()) return;

    const handle = createBridalCorridorScene();
    sceneHandleRef.current = handle;
    handle.updateLights(
      flameStateRef.current.lit,
      flameStateRef.current.active,
      flameStateRef.current.flame,
      flameStateRef.current.inside
    );

    const cleanup = stageCoordinator.register({
      id: "bridal",
      element: sectionEl,
      usesWebGL: true,
      onWebGLState: setWebglActive,
      mountScene: async ({ THREE }) => {
        await handle.mountScene(THREE, sectionEl);
      },
      drawFrame: (frame, ctx) => {
        if (!ctx) return;
        handle.drawFrame(frame.dt, frame.time, frame.reducedMotion, ctx.renderer, ctx.rect);
      },
      disposeScene: () => {
        handle.dispose();
        if (sceneHandleRef.current === handle) sceneHandleRef.current = null;
      },
    });

    return () => {
      cleanup();
    };
  }, []);

  // Track user's carried diya flame across corridor and ignite touched lamp wicks
  const updateFlameFromClient = (clientX: number, clientY: number) => {
    const rect = sectionRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0.02, Math.min(0.98, (clientX - rect.left) / rect.width));
    const y = Math.max(0.05, Math.min(0.95, (clientY - rect.top) / rect.height));
    const nextFlame = { x, y };
    setFlamePos(nextFlame);
    setPointerInside(true);
    syncLightScene(flameStateRef.current.lit, flameStateRef.current.active, nextFlame, true);

    const lampXs = rect.width < 768 ? BRIDAL_LAMP_X_MOBILE : BRIDAL_LAMP_X_DESKTOP;
    if (y > 0.62) {
      for (let i = 0; i < lampXs.length; i++) {
        const lx = lampXs[i]! / 100;
        if (Math.abs(x - lx) < 0.05) {
          igniteLamp(i);
          break;
        }
      }
    }
  };

  const handleAddBridal = () => {
    addToBag({
      uid: activeBride.productId,
      productId: activeBride.productId,
      slug: activeBride.slug,
      name: activeBride.name,
      subtitle: activeBride.subtitle,
      sectionSource: "Bridal Corridor",
      image: activeBride.brideImage,
      unitPricePaise: activeBride.pricePaise,
    });
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1100);
  };

  const hasFlameSprite = isApprovedMediaPath("/media/bridal/flame.webp");
  const hasTravellingDiya = isApprovedMediaPath("/media/bridal/travelling-diya.webp");

  return (
    <section
      ref={sectionRef}
      aria-label="The Bridal Collection — Lit for the vows"
      onPointerMove={(e) => updateFlameFromClient(e.clientX, e.clientY)}
      onPointerLeave={() => {
        setPointerInside(false);
        syncLightScene(
          flameStateRef.current.lit,
          flameStateRef.current.active,
          flameStateRef.current.flame,
          false
        );
      }}
      className="relative z-[2] flex w-full flex-col justify-between overflow-x-hidden overflow-y-auto px-4 pt-16 pb-10 md:px-[var(--gutter)] md:pt-12 md:pb-7 text-white select-none"
      style={{
        minHeight: "max(600px, var(--section-h))",
        background: webglActive ? "transparent" : "#120907",
      }}
    >
      {/* Pre-Dawn Corridor Fallback Plate & Multi-Flame Gradient when WebGL is disabled */}
      {!webglActive && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
          <picture className="block h-full w-full">
            {versionedAvifUrl("/media/bridal/corridor-mobile-bg.webp") && (
              <source
                media="(max-width: 767px)"
                srcSet={versionedAvifUrl("/media/bridal/corridor-mobile-bg.webp")!}
                type="image/avif"
              />
            )}
            <source
              media="(max-width: 767px)"
              srcSet={versionedMediaUrl("/media/bridal/corridor-mobile-bg.webp")}
            />
            {versionedAvifUrl("/media/bridal/corridor-bg.webp") && (
              <source
                srcSet={versionedAvifUrl("/media/bridal/corridor-bg.webp")!}
                type="image/avif"
              />
            )}
            <img
              src={versionedMediaUrl("/media/bridal/corridor-bg.webp")}
              alt=""
              loading={nearViewport ? "eager" : "lazy"}
              decoding="async"
              className="h-full w-full object-cover object-center transition-[filter] duration-500"
              style={{ filter: `brightness(${0.38 + litCount * 0.1})` }}
            />
          </picture>
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle 280px at ${flamePos.x * 100}% ${
                flamePos.y * 100
              }%, rgba(255, 190, 95, 0.28), rgba(10, 5, 4, 0.62))`,
            }}
          />
        </div>
      )}

      {/* Sanctum Center Layer: Real Marigold Arch, Illuminated Bride Portrait & Organic Petals */}
      <BridalArchStage
        activeBride={activeBride}
        activeLamp={activeLamp}
        anyLit={anyLit}
        litCount={litCount}
        revealProgress={revealProgress}
        nearViewport={nearViewport}
      />

      {/* Visitor's Carried Hand Diya Flame (only shown while gliding above lamp pedestals) */}
      {pointerInside && flamePos.y < 0.72 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed md:absolute z-30 -translate-x-1/2 -translate-y-1/2 hidden md:block"
          style={{
            left: `${flamePos.x * 100}%`,
            top: `${flamePos.y * 100}%`,
          }}
        >
          <div className="h-14 w-14 rounded-full bg-[#ffb64d]/35 blur-lg" />
          {hasTravellingDiya ? (
            <picture className="contents">
              {versionedAvifUrl("/media/bridal/travelling-diya.webp") && (
                <source
                  srcSet={versionedAvifUrl("/media/bridal/travelling-diya.webp")!}
                  type="image/avif"
                />
              )}
              <img
                src={versionedMediaUrl("/media/bridal/travelling-diya.webp")}
                alt=""
                loading="lazy"
                decoding="async"
                className="relative -mt-10 h-11 w-11 object-contain drop-shadow-[0_0_14px_rgba(255,180,68,0.8)]"
              />
            </picture>
          ) : (
            <div className="h-5 w-3 rounded-full bg-[#ffcb56]" />
          )}
        </div>
      )}

      {/* Heading & Flame Counter (Centered Mobile Top, Vertically Centered Left Column Desktop) */}
      <div className="order-1 relative z-20 mx-auto w-full max-w-[1680px] pt-2 md:pt-0 md:my-auto pointer-events-none">
        <div className="max-w-[210px] lg:max-w-md mx-auto md:mx-0 text-center md:text-left pointer-events-auto">
          <div className="hidden md:block">
            <span className="atelier-eyebrow atelier-eyebrow--dark">
              {BRAND.sectionCopy.bridal.eyebrow}
            </span>
          </div>
          <h2 className="atelier-heading atelier-heading--dark mt-0 md:mt-1 text-[1.95rem] sm:text-4xl md:text-[clamp(2.2rem,3.6vw,5.2rem)] xl:text-[clamp(2.6rem,4.5vw,5.2rem)]">
            {BRAND.sectionCopy.bridal.title}{" "}
            <span className="shine-word--light md:block">{BRAND.sectionCopy.bridal.lead}</span>
          </h2>
          <p className="mt-1 md:mt-2.5 mx-auto md:mx-0 max-w-[260px] sm:max-w-xs text-[11px] sm:text-sm leading-snug md:leading-relaxed text-white/85">
            {BRAND.sectionCopy.bridal.note}
          </p>

          {/* 7 Flame Counters + Active Lamp Indicator + Accessible Quick Selector */}
          <div className="mt-2 md:mt-4 flex flex-wrap items-center justify-center md:justify-start gap-2.5">
            <div className="flex items-center gap-1" aria-hidden="true">
              {litLamps.map((lit, i) => {
                const isActive = anyLit && activeLamp === i;
                return (
                  <span key={i} className="relative flex flex-col items-center">
                    {hasFlameSprite ? (
                      <picture className="contents">
                        {versionedAvifUrl("/media/bridal/flame.webp") && (
                          <source
                            srcSet={versionedAvifUrl("/media/bridal/flame.webp")!}
                            type="image/avif"
                          />
                        )}
                        <img
                          src={versionedMediaUrl("/media/bridal/flame.webp")}
                          alt=""
                          loading={nearViewport ? "eager" : "lazy"}
                          decoding="async"
                          className="h-4 w-2.5 object-contain transition-all duration-300"
                        style={{
                          opacity: lit ? 1 : 0.25,
                          filter: isActive
                            ? "drop-shadow(0 0 8px #ffe49c)"
                            : lit
                              ? "drop-shadow(0 0 5px #f59c2d)"
                              : "grayscale(1) brightness(0.65)",
                          transform: isActive ? "scale(1.2)" : lit ? "scale(1.0)" : "scale(0.86)",
                        }}
                      />
                      </picture>
                    ) : (
                      <span
                        className="inline-block h-3.5 w-2 rounded-full transition-all duration-300"
                        style={{
                          background: isActive ? "#ffe49c" : lit ? "#f59c2d" : "rgba(255,255,255,0.25)",
                        }}
                      />
                    )}
                    <span
                      className="mt-0.5 h-1 w-1 rounded-full transition-opacity duration-200"
                      style={{
                        opacity: isActive ? 1 : 0,
                        background: "#f7df94",
                      }}
                    />
                  </span>
                );
              })}
            </div>
            <span data-testid="bridal-lit-count" className="text-xs font-semibold text-white/95 tabular-nums">
              {litCount} of 7 lamps lit
            </span>

            <label htmlFor="bridal-quick-selector" className="sr-only">
              Select active bridal lamp directly
            </label>
            <select
              id="bridal-quick-selector"
              data-testid="bridal-quick-selector"
              value={anyLit ? String(activeLamp) : ""}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (!Number.isNaN(val)) igniteLamp(val);
              }}
              className="max-w-full truncate rounded-full border border-[#e2b65c]/45 bg-[#1b0b08]/88 px-3 py-1 text-[10px] lg:text-[11px] font-semibold text-[#f7df94] focus:border-[#e2b65c] focus:outline-none cursor-pointer"
            >
              <option value="" disabled>
                Choose bridal look (1–7)
              </option>
              {BRIDAL_LOOKS.map((b, i) => (
                <option key={b.id} value={i}>
                  Active · Lamp {i + 1} of 7: {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Unified Active Bride Details: Sits Beneath Lamps on Mobile (order-3), Right Column on Desktop */}
      <div className="order-3 relative z-20 mt-1 w-full md:mt-0 md:w-auto md:max-w-[200px] lg:max-w-xs md:absolute md:right-[var(--gutter)] md:top-[44%] md:-translate-y-1/2 md:text-right transition-opacity duration-500 pointer-events-auto">
        {anyLit ? (
          <div
            data-testid="bridal-active-details"
            className="mx-auto md:mx-0 flex md:block max-w-[420px] md:max-w-none items-center justify-between gap-2 rounded-2xl md:rounded-none bg-black/58 md:bg-transparent px-3 py-2 md:p-0 backdrop-blur-xs md:backdrop-blur-none border border-[#e2b65c]/25 md:border-none"
          >
            <div className="min-w-0">
              <Link
                href={`/sarees/${activeBride.slug}`}
                className="block line-clamp-2 md:line-clamp-none text-xs sm:text-base md:text-2xl lg:text-4xl font-extrabold tracking-tight leading-tight md:leading-[1.04] text-white hover:text-[#e2b65c]"
              >
                {activeBride.name}
              </Link>
              <p className="truncate md:whitespace-normal text-[10px] sm:text-xs md:text-sm md:mt-1 text-white/82">
                {activeBride.subtitle}
              </p>
              <p className="text-sm sm:text-base md:text-2xl md:mt-2 font-extrabold text-[#f2cf75]">
                {formatINR(activeBride.pricePaise)}
              </p>
            </div>
            <div className="flex items-center md:justify-end gap-1.5 md:gap-2 shrink-0 md:mt-3">
              <button
                type="button"
                onClick={handleAddBridal}
                data-testid="bridal-add-btn"
                className="pill-btn pill-btn--kumkum !px-3.5 !py-2 !min-h-[40px] md:!px-5 md:!py-2.5 md:!min-h-[46px] text-xs md:text-sm cursor-pointer"
              >
                <span>{addedPulse ? "Added" : "Add to bag"}</span>
                <span className="pill-btn__circle !w-6 !h-6 md:!w-7 md:!h-7">
                  {addedPulse ? "✓" : "+"}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  toggleWishlist({
                    productId: activeBride.productId,
                    slug: activeBride.slug,
                    name: activeBride.name,
                    category: "Bridal",
                    pricePaise: activeBride.pricePaise,
                    image: activeBride.brideImage,
                  })
                }
                aria-label={isWishlisted ? `Remove ${activeBride.name} from wishlist` : `Save ${activeBride.name} to wishlist`}
                aria-pressed={isWishlisted}
                data-testid="bridal-wishlist-btn"
                className="icon-circle-btn !w-9 !h-9 md:!w-11 md:!h-11 text-xs md:text-base cursor-pointer"
                style={{ color: isWishlisted ? "#8e1b2c" : "#15110d" }}
              >
                {isWishlisted ? "♥" : "♡"}
              </button>
            </div>
            <Link
              href={`/sarees/${activeBride.slug}`}
              data-testid="bridal-detail-link"
              className="hidden md:inline-block mt-2 text-xs font-medium text-[#f2cf75]/90 underline underline-offset-4 hover:text-white"
            >
              Explore weave details →
            </Link>
          </div>
        ) : (
          <p className="mx-auto md:mx-0 max-w-[300px] md:max-w-none text-center md:text-right rounded-full border border-[#e2b65c]/40 bg-black/55 px-4 py-1.5 md:py-2 text-[11px] md:text-xs text-[#f2cf75]">
            Touch or press a lamp below to light the first bride
          </p>
        )}
      </div>

      {/* Seven Interactive Antique Brass Kutthuvilakku Lamps (Sits above Mobile Details Bar, Floor on Desktop) */}
      <div className="order-2 md:order-3 mt-auto w-full shrink-0">
        <BridalLampRow
          looks={BRIDAL_LOOKS}
          litLamps={litLamps}
          anyLit={anyLit}
          activeLamp={activeLamp}
          nearViewport={nearViewport}
          onIgnite={igniteLamp}
        />
      </div>
    </section>
  );
}

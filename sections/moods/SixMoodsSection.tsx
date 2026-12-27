"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BRAND } from "@/config/brand";
import { MOOD_ROOMS } from "@/content/moods";
import { MediaSlot } from "@/components/MediaSlot";
import { versionedMediaUrl } from "@/lib/mediaVersion";
import { stageCoordinator } from "@/engine/stage";
import { useAtelierStore } from "@/store/atelierStore";
import {
  buildArchRimStroke,
  buildSingleArchPath,
  getInnerArchParams,
} from "./archGeometry";
import { mountMoodCurtainsScene, type MoodSceneSlotDOM } from "./moodCurtainsScene";

interface ArchBezelProps {
  id: string;
  isOpen: boolean;
  boxWidth: number;
  boxHeight: number;
  webglActive: boolean;
  onTieRefs: (refs: {
    leftPath: SVGPathElement | null;
    rightPath: SVGPathElement | null;
    leftKnot: SVGCircleElement | null;
    rightKnot: SVGCircleElement | null;
  }) => void;
}

/**
 * Pixel-accurate carved limestone + metallic brass temple arch frame with uniform wall
 * thickness, inner bevel recess, center brass Kalash finial, and dynamic tie-back cords.
 */
function ArchBezel({
  id,
  isOpen,
  boxWidth,
  boxHeight,
  webglActive,
  onTieRefs,
}: ArchBezelProps) {
  const {
    outer,
    innerSidePad,
    innerApexY,
    innerDomeH,
    bevelMidSidePad,
    bevelMidApexY,
    bevelMidDomeH,
  } = getInnerArchParams(boxWidth, boxHeight);

  const outerPath = buildSingleArchPath(
    boxWidth,
    boxHeight,
    outer.outerInset,
    outer.apexY,
    outer.domeH
  );
  const innerPath = buildSingleArchPath(
    boxWidth,
    boxHeight,
    innerSidePad,
    innerApexY,
    innerDomeH
  );
  const midGrooveStroke = buildArchRimStroke(
    boxWidth,
    boxHeight,
    bevelMidSidePad,
    bevelMidApexY,
    bevelMidDomeH
  );
  const outerRimStroke = buildArchRimStroke(
    boxWidth,
    boxHeight,
    outer.outerInset,
    outer.apexY,
    outer.domeH
  );
  const innerRimStroke = buildArchRimStroke(
    boxWidth,
    boxHeight,
    innerSidePad,
    innerApexY,
    innerDomeH
  );

  const cx = boxWidth * 0.5;
  const finialScale = boxWidth < 180 ? 0.86 : 1;
  const waistY = boxHeight * 0.56;
  const fallbackSpan = isOpen ? Math.max(14, (boxWidth - innerSidePad * 2) * 0.115) : 0;

  return (
    <svg
      className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
      viewBox={`0 0 ${boxWidth} ${boxHeight}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{
        filter: isOpen
          ? "drop-shadow(0 16px 28px rgba(21,17,13,0.16))"
          : "drop-shadow(0 10px 18px rgba(21,17,13,0.12))",
      }}
    >
      <defs>
        <linearGradient id={`arch-stone-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#d7c8ae" />
          <stop offset="22%" stopColor="#faf4e8" />
          <stop offset="52%" stopColor="#efe4d0" />
          <stop offset="82%" stopColor="#f8f1e4" />
          <stop offset="100%" stopColor="#c5b08d" />
        </linearGradient>
        <linearGradient id={`arch-gold-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f6df98" />
          <stop offset="45%" stopColor="#b8862f" />
          <stop offset="100%" stopColor="#7c5312" />
        </linearGradient>
        <radialGradient id={`arch-finial-bulb-${id}`} cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#fff3c4" />
          <stop offset="45%" stopColor="#dfb15b" />
          <stop offset="100%" stopColor="#7c5312" />
        </radialGradient>
        <linearGradient id={`tie-cord-${id}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#855a14" />
          <stop offset="50%" stopColor="#f6df98" />
          <stop offset="100%" stopColor="#b8862f" />
        </linearGradient>
        <clipPath id={`arch-clip-${id}`} clipPathUnits="userSpaceOnUse">
          <path d={innerPath} />
        </clipPath>
      </defs>

      {/* Carved Limestone Architectural Bezel Ring */}
      <path d={`${outerPath} ${innerPath}`} fill={`url(#arch-stone-${id})`} fillRule="evenodd" />

      {/* Recessed Architectural Mid-Bevel Step Groove */}
      <path
        d={midGrooveStroke}
        fill="none"
        stroke="rgba(104, 76, 36, 0.34)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d={midGrooveStroke}
        fill="none"
        stroke="rgba(255, 250, 240, 0.65)"
        strokeWidth="0.9"
        transform="translate(0, 1.2)"
        strokeLinejoin="round"
      />

      {/* Outer & Inner Metallic Gold Brass Piping */}
      <path
        d={outerRimStroke}
        fill="none"
        stroke={`url(#arch-gold-${id})`}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d={innerRimStroke}
        fill="none"
        stroke={`url(#arch-gold-${id})`}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />

      {/* Braided Gold Waist Tie-Back Cords + Rings (imperatively updated by GL spring when webglActive) */}
      <g>
        <path
          ref={(el) =>
            onTieRefs({
              leftPath: el,
              rightPath: null,
              leftKnot: null,
              rightKnot: null,
            })
          }
          d={
            webglActive
              ? undefined
              : isOpen
                ? `M ${innerSidePad - 2} ${waistY - 3} Q ${innerSidePad + fallbackSpan * 0.5} ${waistY + 9} ${innerSidePad + fallbackSpan + 2} ${waistY - 1}`
                : ""
          }
          fill="none"
          stroke={`url(#tie-cord-${id})`}
          strokeWidth="3.6"
          strokeLinecap="round"
          style={webglActive ? undefined : { opacity: isOpen ? 0.95 : 0 }}
        />
        <circle
          ref={(el) =>
            onTieRefs({
              leftPath: null,
              rightPath: null,
              leftKnot: el,
              rightKnot: null,
            })
          }
          cx={webglActive ? undefined : innerSidePad + fallbackSpan + 1}
          cy={webglActive ? undefined : waistY - 0.5}
          r="3.3"
          fill="#f6df98"
          stroke="#7c5312"
          strokeWidth="1.1"
          style={webglActive ? undefined : { opacity: isOpen ? 0.95 : 0 }}
        />
        <path
          ref={(el) =>
            onTieRefs({
              leftPath: null,
              rightPath: el,
              leftKnot: null,
              rightKnot: null,
            })
          }
          d={
            webglActive
              ? undefined
              : isOpen
                ? `M ${boxWidth - innerSidePad + 2} ${waistY - 3} Q ${boxWidth - innerSidePad - fallbackSpan * 0.5} ${waistY + 9} ${boxWidth - innerSidePad - fallbackSpan - 2} ${waistY - 1}`
                : ""
          }
          fill="none"
          stroke={`url(#tie-cord-${id})`}
          strokeWidth="3.6"
          strokeLinecap="round"
          style={webglActive ? undefined : { opacity: isOpen ? 0.95 : 0 }}
        />
        <circle
          ref={(el) =>
            onTieRefs({
              leftPath: null,
              rightPath: null,
              leftKnot: null,
              rightKnot: el,
            })
          }
          cx={webglActive ? undefined : boxWidth - innerSidePad - fallbackSpan - 1}
          cy={webglActive ? undefined : waistY - 0.5}
          r="3.3"
          fill="#f6df98"
          stroke="#7c5312"
          strokeWidth="1.1"
          style={webglActive ? undefined : { opacity: isOpen ? 0.95 : 0 }}
        />
      </g>

      {/* Unstretched Brass Kalash Finial at Temple Crown */}
      <g transform={`translate(${cx.toFixed(1)}, ${outer.apexY.toFixed(1)}) scale(${finialScale})`}>
        <rect x="-7.5" y="-3.5" width="15" height="3.2" rx="1.4" fill={`url(#arch-gold-${id})`} />
        <ellipse cx="0" cy="-7" rx="5.2" ry="3.2" fill={`url(#arch-finial-bulb-${id})`} stroke="#7c5312" strokeWidth="0.9" />
        <circle cx="0" cy="-14.2" r="3.4" fill={`url(#arch-finial-bulb-${id})`} stroke="#7c5312" strokeWidth="0.85" />
        <path d="M -1.5 -17.4 L 0 -24.5 L 1.5 -17.4 Z" fill="#f6df98" stroke="#855a14" strokeWidth="0.7" />
      </g>
    </svg>
  );
}

interface ArchApertureBoxProps {
  mood: (typeof MOOD_ROOMS)[number];
  isOpen: boolean;
  isMobile?: boolean;
  webglActive: boolean;
  parallax: { x: number; y: number };
  onRegisterEl: (el: HTMLDivElement | null) => void;
  onTieRefs: (refs: {
    leftPath: SVGPathElement | null;
    rightPath: SVGPathElement | null;
    leftKnot: SVGCircleElement | null;
    rightKnot: SVGCircleElement | null;
  }) => void;
  onStepInside: () => void;
}

function ArchApertureBox({
  mood,
  isOpen,
  isMobile = false,
  webglActive,
  parallax,
  onRegisterEl,
  onTieRefs,
  onStepInside,
}: ArchApertureBoxProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>({
    w: isMobile ? 280 : isOpen ? 460 : 220,
    h: isMobile ? 460 : 620,
  });

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 12 && r.height > 40) {
        setSize((prev) =>
          Math.abs(prev.w - r.width) > 0.4 || Math.abs(prev.h - r.height) > 0.4
            ? { w: r.width, h: r.height }
            : prev
        );
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const m = mood.curtainMaterial;
  const clipId = `arch-clip-${isMobile ? "m" : "d"}-${mood.id}`;

  return (
    <div
      ref={(el) => {
        boxRef.current = el;
        onRegisterEl(el);
      }}
      className="relative w-full h-full min-h-0"
    >
      {/* Aperture Interior: Real Photo Layer + Non-WebGL Silk Curtain Fallback + Open Caption CTA */}
      <div
        className={`absolute inset-0 overflow-hidden ${webglActive ? "bg-transparent" : "bg-[#1a0d0a]"}`}
        style={{ clipPath: `url(#${clipId})` }}
      >
        {/* Real Fashion Photograph Layer (mounted eagerly for instant SSR/SEO/fallback, WebGL takes over cleanly) */}
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: webglActive ? 0 : isOpen ? 1 : 0.72,
            transform:
              !webglActive && isOpen
                ? `translate3d(${(parallax.x * 7).toFixed(1)}px, ${(parallax.y * 5).toFixed(1)}px, 0) scale(1.03)`
                : "scale(1)",
          }}
        >
          <MediaSlot
            src={mood.womanImage}
            alt={`${mood.title} editorial lifestyle portrait wearing silk saree`}
            material={m}
            skuLabel={`mood-${mood.id}`}
            fallbackLabel={mood.caption}
            viewType="mood-portrait"
            loading="eager"
            fetchPriority="low"
            className="h-full w-full !rounded-none !border-0 !p-0"
            imgClassName="h-full w-full object-cover object-top"
          />
        </div>

        {/* High-Craft Non-WebGL Silk Curtains (used cleanly when WebGL is disabled e.g. ?nowebgl=1 or WebKit) */}
        {!webglActive &&
          ([-1, 1] as const).map((side) => {
            const clipCurve =
              side === -1
                ? isOpen
                  ? "polygon(0 0, 26% 0, 12% 56%, 16% 100%, 0 100%)"
                  : "polygon(0 0, 50.8% 0, 50.8% 100%, 0 100%)"
                : isOpen
                  ? "polygon(74% 0, 100% 0, 100% 100%, 84% 100%, 88% 56%)"
                  : "polygon(49.2% 0, 100% 0, 100% 100%, 49.2% 100%)";
            return (
              <div
                key={side}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
                style={{
                  clipPath: clipCurve,
                  transition: "clip-path 0.6s cubic-bezier(0.16, 1, 0.3, 1)",
                  background: `linear-gradient(${side === -1 ? "105deg" : "255deg"}, ${m.warpHex} 0%, ${m.weftHex} 66%, ${m.borderHex} 100%)`,
                }}
              >
                {/* Cylindrical silk folds */}
                <div
                  className="absolute inset-0"
                  style={{
                    backgroundImage: `repeating-linear-gradient(90deg, rgba(0,0,0,0.34) 0%, rgba(255,255,255,0.16) 42%, rgba(0,0,0,0.36) 84%)`,
                    backgroundSize: isOpen ? "26px 100%" : "44px 100%",
                  }}
                />
                {/* Ornate Woven Zari Hem Texture in Silk's Exact Hue */}
                <div
                  className="absolute inset-x-0 bottom-0 h-[16.5%] border-t overflow-hidden"
                  style={{
                    borderColor: m.zariHex,
                    background: `linear-gradient(180deg, ${m.weftHex} 0%, ${m.borderHex} 100%)`,
                  }}
                >
                  <div
                    className="h-full w-full opacity-85"
                    style={{
                      backgroundImage: `url('${versionedMediaUrl("/media/textures/zari-border.webp")}')`,
                      backgroundSize: "190px 100%",
                      backgroundRepeat: "repeat-x",
                      mixBlendMode: "screen",
                    }}
                  />
                </div>
              </div>
            );
          })}

        {/* Active Arch Caption & Exclusive "Step inside" Pill CTA */}
        {isOpen && (
          <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col items-center justify-end bg-gradient-to-t from-black/78 via-black/32 to-transparent px-4 pb-5 pt-14 text-center">
            <p className="mb-2.5 text-xs sm:text-sm font-medium text-white drop-shadow-sm">
              {mood.caption}
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStepInside();
              }}
              data-testid={isMobile ? `mood-mobile-step-${mood.id}` : `mood-step-inside-${mood.id}`}
              className="pill-btn pill-btn--paper text-xs"
            >
              <span>Step inside</span>
              <span className="pill-btn__circle">→</span>
            </button>
          </div>
        )}
      </div>

      {/* Carved Limestone & Brass Temple Arch Bezel + Finial + Tie-Back Cords */}
      <ArchBezel
        id={`${isMobile ? "m" : "d"}-${mood.id}`}
        isOpen={isOpen}
        boxWidth={size.w}
        boxHeight={size.h}
        webglActive={webglActive}
        onTieRefs={onTieRefs}
      />
    </div>
  );
}

export function SixMoodsSection() {
  const selectedMoodId = useAtelierStore((s) => s.selectedMoodId);
  const setSelectedMoodId = useAtelierStore((s) => s.setSelectedMoodId);
  const setCatalogueFilter = useAtelierStore((s) => s.setCatalogueFilter);
  const setCatalogueCenterIndex = useAtelierStore((s) => s.setCatalogueCenterIndex);
  const globalPaused = useAtelierStore((s) => s.globalPaused);

  const [userTouched, setUserTouched] = useState(false);
  const [webglActive, setWebglActive] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const sectionRef = useRef<HTMLElement>(null);
  const mobileRowRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const slotsRef = useRef<Record<string, MoodSceneSlotDOM>>({});
  const selectedIdRef = useRef(selectedMoodId);
  const parallaxRef = useRef({ x: 0, y: 0 });
  const idleVisibleMsRef = useRef(0);

  useEffect(() => {
    selectedIdRef.current = selectedMoodId;
  }, [selectedMoodId]);

  useEffect(() => {
    parallaxRef.current = parallax;
  }, [parallax]);

  const ensureSlot = (id: string): MoodSceneSlotDOM => {
    if (!slotsRef.current[id]) {
      slotsRef.current[id] = {
        apertureEl: null,
        mobileApertureEl: null,
        tieLeftPathEl: null,
        tieRightPathEl: null,
        tieLeftKnotEl: null,
        tieRightKnotEl: null,
        mobileTieLeftPathEl: null,
        mobileTieRightPathEl: null,
        mobileTieLeftKnotEl: null,
        mobileTieRightKnotEl: null,
      };
    }
    return slotsRef.current[id]!;
  };

  // Register unified Three.js GLSL Silk Curtains + Backlit Portrait scene onto shared StageCoordinator
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !stageCoordinator.isWebGLAllowed()) return;
    return mountMoodCurtainsScene({
      sectionEl: el,
      slotsRef,
      selectedIdRef,
      parallaxRef,
      onWebGLState: setWebglActive,
    });
  }, []);

  const activeIndex = Math.max(
    0,
    MOOD_ROOMS.findIndex((m) => m.id === selectedMoodId)
  );

  // Mobile opens initially centered on Wedding Edit (matching ref 15 centre)
  useEffect(() => {
    if (typeof window === "undefined" || window.innerWidth >= 768) return;
    if (userTouched) return;
    const mobileFirst = MOOD_ROOMS[0]?.id;
    if (mobileFirst && useAtelierStore.getState().selectedMoodId === "festive-radiance") {
      setSelectedMoodId(mobileFirst);
    }
    mobileRowRef.current?.scrollTo({ left: 0, behavior: "auto" });
  }, [setSelectedMoodId, userTouched]);

  // Idle walkthrough accumulates dwell time ONLY while Six Moods holds >55% of the viewport
  useEffect(() => {
    idleVisibleMsRef.current = 0;
    if (userTouched || globalPaused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const visibleH =
        Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
      if (visibleH < window.innerHeight * 0.55) {
        idleVisibleMsRef.current = 0;
        return;
      }
      idleVisibleMsRef.current += 500;
      if (idleVisibleMsRef.current < 4500) return;
      idleVisibleMsRef.current = 0;

      const curIdx = MOOD_ROOMS.findIndex(
        (m) => m.id === useAtelierStore.getState().selectedMoodId
      );
      const nextIdx = (curIdx + 1) % MOOD_ROOMS.length;
      const next = MOOD_ROOMS[nextIdx]!;
      setSelectedMoodId(next.id);
      if (window.innerWidth < 768 && mobileRowRef.current) {
        const row = mobileRowRef.current;
        const child = row.children[nextIdx] as HTMLElement | undefined;
        if (child) {
          row.scrollTo({
            left: Math.max(0, child.offsetLeft - (row.clientWidth - child.clientWidth) / 2),
            behavior: "smooth",
          });
        }
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [globalPaused, setSelectedMoodId, userTouched]);

  const handleSelectMood = (id: string) => {
    setUserTouched(true);
    setSelectedMoodId(id);
  };

  const handleStepInside = (mood: (typeof MOOD_ROOMS)[number]) => {
    if (mood.targetFilterCategory) {
      setCatalogueFilter({ category: mood.targetFilterCategory, color: "All", priceRange: "All" });
      setCatalogueCenterIndex(0);
    }
    const target = document.getElementById(mood.targetSectionId);
    target?.scrollIntoView({ behavior: "smooth" });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = sectionRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    setParallax({ x: nx, y: ny });
  };

  const scrollMobileTo = (index: number) => {
    const clamped = Math.max(0, Math.min(MOOD_ROOMS.length - 1, index));
    const mood = MOOD_ROOMS[clamped]!;
    handleSelectMood(mood.id);
    const row = mobileRowRef.current;
    if (!row) return;
    const child = row.children[clamped] as HTMLElement | undefined;
    if (child) {
      row.scrollTo({
        left: Math.max(0, child.offsetLeft - (row.clientWidth - child.clientWidth) / 2),
        behavior: "smooth",
      });
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Six moods, six silks"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setParallax({ x: 0, y: 0 })}
      className="relative z-[2] flex w-full flex-col justify-between overflow-hidden px-4 pt-5 pb-4 md:px-[var(--gutter)] md:pt-24 md:pb-4"
      style={{
        height: "var(--section-h)",
        minHeight: 580,
        backgroundColor: webglActive ? "transparent" : "#ffffff",
      }}
    >
      {/* Header Row cleanly tucked below floating navigation bar */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1680px] flex-col md:flex-row md:items-end justify-between gap-1.5 pb-1 md:pb-2 pr-20 md:pr-0 shrink-0">
        <div>
          <span className="atelier-eyebrow">{BRAND.sectionCopy.moods.eyebrow}</span>
          <h2 className="atelier-heading mt-1">
            {BRAND.sectionCopy.moods.title}{" "}
            <span className="shine-word">{BRAND.sectionCopy.moods.lead}</span>
          </h2>
        </div>
        <p className="max-w-xs text-xs sm:text-sm leading-relaxed text-[#6f685f] md:text-right">
          {BRAND.sectionCopy.moods.note}
        </p>
      </div>

      {/* Desktop Six Expanding Pointed Cusped Temple Arches */}
      <div
        className="relative z-10 mx-auto hidden md:flex w-full max-w-[1680px] flex-1 min-h-0 items-end gap-2.5 lg:gap-3.5 pt-1"
        role="tablist"
        aria-label="Silk mood rooms"
      >
        {MOOD_ROOMS.map((mood) => {
          const isOpen = mood.id === selectedMoodId;
          const m = mood.curtainMaterial;

          return (
            <div
              key={mood.id}
              ref={(el) => {
                tabRefs.current[mood.id] = el;
              }}
              role="tab"
              aria-selected={isOpen}
              tabIndex={0}
              data-testid={`mood-arch-${mood.id}`}
              onMouseEnter={() => handleSelectMood(mood.id)}
              onFocus={() => handleSelectMood(mood.id)}
              onClick={() => handleSelectMood(mood.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSelectMood(mood.id);
                } else if (e.key === "ArrowRight") {
                  e.preventDefault();
                  const cur = Math.max(
                    0,
                    MOOD_ROOMS.findIndex((r) => r.id === selectedIdRef.current)
                  );
                  const next = MOOD_ROOMS[(cur + 1) % MOOD_ROOMS.length]!;
                  handleSelectMood(next.id);
                  tabRefs.current[next.id]?.focus();
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  const cur = Math.max(
                    0,
                    MOOD_ROOMS.findIndex((r) => r.id === selectedIdRef.current)
                  );
                  const prev = MOOD_ROOMS[(cur - 1 + MOOD_ROOMS.length) % MOOD_ROOMS.length]!;
                  handleSelectMood(prev.id);
                  tabRefs.current[prev.id]?.focus();
                }
              }}
              className="group relative flex flex-col items-center justify-end min-h-0 h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-[#b8862f]"
              style={{
                flexGrow: isOpen ? 2.05 : 1,
                flexBasis: 0,
                transition: "flex-grow 0.65s cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            >
              {/* Arch Crown Height Balanced Across All Six Windows */}
              <div
                className="relative w-full min-h-0"
                style={{
                  height: isOpen ? "91%" : "87%",
                  transition: "height 0.65s cubic-bezier(0.16, 1, 0.3, 1)",
                }}
              >
                <ArchApertureBox
                  mood={mood}
                  isOpen={isOpen}
                  webglActive={webglActive}
                  parallax={parallax}
                  onRegisterEl={(el) => {
                    ensureSlot(mood.id).apertureEl = el;
                  }}
                  onTieRefs={({ leftPath, rightPath, leftKnot, rightKnot }) => {
                    const slot = ensureSlot(mood.id);
                    if (leftPath !== null) slot.tieLeftPathEl = leftPath;
                    if (rightPath !== null) slot.tieRightPathEl = rightPath;
                    if (leftKnot !== null) slot.tieLeftKnotEl = leftKnot;
                    if (rightKnot !== null) slot.tieRightKnotEl = rightKnot;
                  }}
                  onStepInside={() => handleStepInside(mood)}
                />
              </div>

              {/* Polished Marble Gallery Sill Reflection Beneath Threshold */}
              <div className="relative flex flex-col items-center w-full shrink-0">
                <div
                  aria-hidden="true"
                  className="pointer-events-none h-5 w-[90%] rounded-b-lg blur-[3px] transition-opacity duration-500"
                  style={{
                    background: isOpen
                      ? `linear-gradient(180deg, ${m.zariHex}66 0%, ${m.warpHex}44 45%, transparent 100%)`
                      : `linear-gradient(180deg, ${m.borderHex}55 0%, ${m.zariHex}33 48%, transparent 100%)`,
                    opacity: isOpen ? 0.92 : 0.62,
                  }}
                />
                <span
                  className="-mt-3.5 text-center font-bold tracking-tight transition-colors"
                  style={{
                    color: isOpen ? "#8e1b2c" : "#15110d",
                    fontSize: isOpen ? "1.125rem" : "0.9rem",
                  }}
                >
                  {mood.title}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile Touch-Driven Horizontal Sequence with WebGL Silk Curtains & Peeking Neighbor Arch */}
      <div className="relative z-10 flex md:hidden flex-1 min-h-0 flex-col justify-between pt-2">
        <div
          ref={mobileRowRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const itemW = el.clientWidth * 0.72;
            const idx = Math.round(el.scrollLeft / Math.max(1, itemW));
            const mood = MOOD_ROOMS[Math.max(0, Math.min(MOOD_ROOMS.length - 1, idx))];
            if (mood && mood.id !== selectedMoodId) {
              setSelectedMoodId(mood.id);
            }
          }}
          className="flex flex-1 min-h-0 items-stretch gap-3.5 overflow-x-auto snap-x snap-mandatory px-[13vw] pb-1 scrollbar-none"
          style={{ touchAction: "pan-x pan-y" }}
        >
          {MOOD_ROOMS.map((mood, idx) => {
            const isOpen = mood.id === selectedMoodId;
            const m = mood.curtainMaterial;
            return (
              <div
                key={mood.id}
                data-testid={`mood-mobile-card-${mood.id}`}
                onClick={() => scrollMobileTo(idx)}
                className="snap-center shrink-0 flex flex-col items-center w-[72vw] max-w-[295px] min-h-0 cursor-pointer"
              >
                <div className="relative w-full flex-1 min-h-0">
                  <ArchApertureBox
                    mood={mood}
                    isOpen={isOpen}
                    isMobile
                    webglActive={webglActive}
                    parallax={parallax}
                    onRegisterEl={(el) => {
                      ensureSlot(mood.id).mobileApertureEl = el;
                    }}
                    onTieRefs={({ leftPath, rightPath, leftKnot, rightKnot }) => {
                      const slot = ensureSlot(mood.id);
                      if (leftPath !== null) slot.mobileTieLeftPathEl = leftPath;
                      if (rightPath !== null) slot.mobileTieRightPathEl = rightPath;
                      if (leftKnot !== null) slot.mobileTieLeftKnotEl = leftKnot;
                      if (rightKnot !== null) slot.mobileTieRightKnotEl = rightKnot;
                    }}
                    onStepInside={() => handleStepInside(mood)}
                  />
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none h-3.5 w-[88%] rounded-b-lg blur-[2.5px]"
                  style={{
                    background: `linear-gradient(180deg, ${m.borderHex}55 0%, ${m.zariHex}33 52%, transparent 100%)`,
                  }}
                />
                <span
                  className="-mt-1 text-sm font-bold"
                  style={{ color: isOpen ? "#8e1b2c" : "#15110d" }}
                >
                  {mood.title}
                </span>
              </div>
            );
          })}
        </div>

        {/* Mobile Touch Controls: Previous/Next + 6 Dot Tabs */}
        <div className="flex items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => scrollMobileTo((activeIndex - 1 + MOOD_ROOMS.length) % MOOD_ROOMS.length)}
            aria-label="Previous silk mood"
            className="h-7 w-7 rounded-full border border-[#b8862f]/45 bg-white text-xs font-bold text-[#15110d] cursor-pointer"
          >
            ‹
          </button>
          <div className="flex items-center gap-1.5">
            {MOOD_ROOMS.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => scrollMobileTo(idx)}
                aria-label={`Focus ${m.title}`}
                aria-pressed={idx === activeIndex}
                className="h-2 rounded-full transition-all cursor-pointer"
                style={{
                  width: idx === activeIndex ? 22 : 8,
                  background: idx === activeIndex ? "#8e1b2c" : "#d8d1c7",
                }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => scrollMobileTo((activeIndex + 1) % MOOD_ROOMS.length)}
            aria-label="Next silk mood"
            className="h-7 w-7 rounded-full border border-[#b8862f]/45 bg-white text-xs font-bold text-[#15110d] cursor-pointer"
          >
            ›
          </button>
        </div>
      </div>
    </section>
  );
}

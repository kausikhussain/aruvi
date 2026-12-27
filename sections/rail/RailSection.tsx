"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BRAND } from "@/config/brand";
import { RAIL_CATEGORIES, RAIL_PIECES } from "@/content/rail";
import type { RailCategory, RailPiece } from "@/content/schemas";
import { stageCoordinator } from "@/engine/stage";
import { VerletChain } from "@/engine/springs";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";
import { RailCategoryBar } from "./RailCategoryBar";
import { RailGarmentButton } from "./RailGarmentButton";
import { RailInspectionModal } from "./RailInspectionModal";

interface GarmentPhysics {
  chain: VerletChain;
  angleDeg: number;
  spreadX: number;
  bendBottomDeg: number;
  turnDeg: number;
}

const RAIL_ANGLE_DESKTOP_DEG = 1.6;
const RAIL_ANGLE_MOBILE_DEG = 0;

export function RailSection() {
  const hydrated = useAtelierHydrated();
  const addToBag = useAtelierStore((s) => s.addToBag);
  const toggleWishlist = useAtelierStore((s) => s.toggleWishlist);
  const wishlist = useAtelierStore((s) => s.wishlist);
  const railCategory = useAtelierStore((s) => s.railCategory);
  const setRailCategory = useAtelierStore((s) => s.setRailCategory);

  const activeCategory = (
    RAIL_CATEGORIES.includes(railCategory as RailCategory) ? railCategory : "Silk Sarees"
  ) as RailCategory;

  const [scrollOffset, setScrollOffset] = useState(0);
  const [takenOffPiece, setTakenOffPiece] = useState<RailPiece | null>(null);
  const [frontSide, setFrontSide] = useState<"front" | "back">("front");
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [sizeHelpOpen, setSizeHelpOpen] = useState(false);
  const [addedPulse, setAddedPulse] = useState(false);
  const [stageWidth, setStageWidth] = useState(1440);
  const [mobileScrollBounds, setMobileScrollBounds] = useState({ left: false, right: true });

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const didDragRef = useRef(false);

  const sectionRef = useRef<HTMLElement>(null);
  const railStageRef = useRef<HTMLDivElement>(null);
  const railScrollerRef = useRef<HTMLDivElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const pointerNormX = useRef(-1);
  const pointerVelX = useRef(0);
  const chainsRef = useRef<Map<string, GarmentPhysics>>(new Map());
  const garmentDomRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useLayoutEffect(() => {
    const stageEl = railStageRef.current;
    const outerEl = sectionRef.current;
    const el = stageEl ?? outerEl;
    if (!el) return;
    const syncW = () => {
      const stageW = (stageEl ?? el).getBoundingClientRect().width;
      const outerW = outerEl ? outerEl.clientWidth - 96 : stageW;
      const w = Math.min(stageW, outerW > 100 ? outerW : stageW);
      if (w > 100) setStageWidth(w);
    };
    syncW();
    const ro = new ResizeObserver(syncW);
    ro.observe(el);
    if (outerEl && outerEl !== el) ro.observe(outerEl);
    window.addEventListener("resize", syncW, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", syncW);
    };
  }, []);

  const visiblePieces = useMemo(() => {
    if (activeCategory === "All pieces") return [...RAIL_PIECES];
    return RAIL_PIECES.filter((p) => p.categories.includes(activeCategory));
  }, [activeCategory]);

  const closeModal = useCallback(() => {
    setTakenOffPiece(null);
  }, []);

  // Restore focus cleanly once inspection overlay unmounts
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (takenOffPiece) {
      wasOpenRef.current = true;
      return;
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const trigger = lastTriggerRef.current;
      lastTriggerRef.current = null;
      trigger?.focus();
    }
  }, [takenOffPiece]);

  const selectCategory = (cat: RailCategory) => {
    setRailCategory(cat);
    setScrollOffset(0);
    if (railScrollerRef.current) {
      railScrollerRef.current.scrollTo({ left: 0, behavior: "auto" });
    }
    setTakenOffPiece(null);
    lastTriggerRef.current = null;
  };

  // Step 8-point Verlet cloth chains + mutual neighbour collision push on StageCoordinator clock
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    for (const p of RAIL_PIECES) {
      if (!chainsRef.current.has(p.id)) {
        chainsRef.current.set(p.id, {
          chain: new VerletChain(8, 0.14, -0.45, 0.93),
          angleDeg: 0,
          spreadX: 0,
          bendBottomDeg: 0,
          turnDeg: 0,
        });
      }
    }

    return stageCoordinator.registerDomTicker({
      id: "rail-verlet",
      element: el,
      tick: (frame, now) => {
        if (frame.reducedMotion) return;
        const dt = Math.min(0.033, frame.dt);
        const list = visiblePieces;
        const count = list.length;
        const focusNorm = pointerNormX.current;
        pointerVelX.current *= 0.88;

        for (let i = 0; i < count; i++) {
          const piece = list[i]!;
          const phys = chainsRef.current.get(piece.id);
          if (!phys) continue;

          const slotNorm = (i + 0.5) / Math.max(1, count);
          let push = 0;
          let spread = 0;

          if (focusNorm >= 0) {
            const d = slotNorm - focusNorm;
            const absD = Math.abs(d);
            if (absD < 0.14) {
              const strength = 1 - absD / 0.14;
              push =
                pointerVelX.current * 0.0085 * strength +
                Math.sin(now * 0.006 + i) * 0.02 * strength;
              spread = Math.sign(d || 1) * strength * 17;
            }
          }

          // Neighbours pushed into proximity transfer momentum gently
          if (i > 0) {
            const prevPhys = chainsRef.current.get(list[i - 1]!.id);
            if (prevPhys && prevPhys.angleDeg > 2.2) {
              push += (prevPhys.angleDeg - 2.2) * 0.003;
            }
          }
          if (i < count - 1) {
            const nextPhys = chainsRef.current.get(list[i + 1]!.id);
            if (nextPhys && nextPhys.angleDeg < -2.2) {
              push += (nextPhys.angleDeg + 2.2) * 0.003;
            }
          }

          const draught = Math.sin(now * 0.0014 + i * 0.9) * 0.014;
          phys.chain.applyImpulse(4, push * 0.018);
          phys.chain.applyImpulse(7, push * 0.026);
          phys.chain.step(dt, draught, 0, 2);

          const mid = phys.chain.nodes[4]!;
          const tip = phys.chain.nodes[7]!;
          const targetAngle = Math.max(-15, Math.min(15, tip.x * 84));
          const targetBend = Math.max(-9, Math.min(9, (tip.x - mid.x) * 90));
          const targetTurn = Math.max(-6, Math.min(6, tip.x * 32));

          phys.angleDeg += (targetAngle - phys.angleDeg) * 0.2;
          phys.bendBottomDeg += (targetBend - phys.bendBottomDeg) * 0.2;
          phys.spreadX += (spread - phys.spreadX) * 0.18;
          phys.turnDeg += (targetTurn - phys.turnDeg) * 0.16;

          const dom = garmentDomRefs.current[piece.id];
          if (dom) {
            dom.style.transform = `translate3d(${phys.spreadX.toFixed(1)}px, 0, 0) perspective(1100px) rotateY(${phys.turnDeg.toFixed(2)}deg) rotateZ(${phys.angleDeg.toFixed(2)}deg) skewX(${(phys.bendBottomDeg * 0.34).toFixed(2)}deg)`;
          }
        }
      },
    });
  }, [visiblePieces]);

  const openPiece = useCallback(
    (piece: RailPiece) => {
      if (didDragRef.current) {
        didDragRef.current = false;
        return;
      }
      if (!takenOffPiece) {
        lastTriggerRef.current =
          garmentDomRefs.current[piece.id] ??
          (typeof document !== "undefined" && document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null);
      }
      setTakenOffPiece(piece);
      setFrontSide("front");
      setSelectedSize(null);
      setSizeHelpOpen(false);
      setAddedPulse(false);
    },
    [takenOffPiece]
  );

  const stepTakenOff = useCallback(
    (delta: number) => {
      if (!takenOffPiece) return;
      const idx = visiblePieces.findIndex((p) => p.id === takenOffPiece.id);
      if (idx < 0) return;
      const next = visiblePieces[(idx + delta + visiblePieces.length) % visiblePieces.length]!;
      openPiece(next);
    },
    [takenOffPiece, visiblePieces, openPiece]
  );

  const activeIndexInCategory = takenOffPiece
    ? visiblePieces.findIndex((p) => p.id === takenOffPiece.id)
    : -1;

  const isWishlisted = Boolean(
    takenOffPiece &&
      hydrated &&
      wishlist.some((w) => w.productId === takenOffPiece.productId)
  );

  const handleAddTakenOff = () => {
    if (!takenOffPiece) return;
    if (takenOffPiece.hasSizes && !selectedSize) return;
    addToBag({
      uid: `${takenOffPiece.productId}-${selectedSize ?? "std"}`,
      productId: takenOffPiece.productId,
      slug: takenOffPiece.slug,
      name: takenOffPiece.name,
      subtitle: takenOffPiece.kindLabel,
      sectionSource: "The Rail",
      image: takenOffPiece.frontImage,
      unitPricePaise: takenOffPiece.pricePaise,
      size: selectedSize ?? undefined,
    });
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1100);
  };

  const isDesktop = stageWidth >= 1024;
  const visibleSliceCount = 13;
  const maxOffset = isDesktop ? Math.max(0, visiblePieces.length - visibleSliceCount) : 0;
  const clampedOffset = Math.min(scrollOffset, maxOffset);
  const displayPieces =
    !isDesktop || visiblePieces.length <= visibleSliceCount
      ? visiblePieces
      : visiblePieces.slice(clampedOffset, clampedOffset + visibleSliceCount);

  const syncMobileScrollBounds = useCallback(() => {
    const el = railScrollerRef.current;
    if (!el || isDesktop) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setMobileScrollBounds((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    );
  }, [isDesktop]);

  useEffect(() => {
    if (isDesktop) return;
    const raf = requestAnimationFrame(syncMobileScrollBounds);
    return () => cancelAnimationFrame(raf);
  }, [isDesktop, visiblePieces.length, syncMobileScrollBounds]);

  const handleSlideRail = useCallback(
    (delta: number) => {
      if (!isDesktop && railScrollerRef.current) {
        const el = railScrollerRef.current;
        const stepPx = Math.max(190, Math.round(el.clientWidth * 0.65));
        el.scrollBy({ left: Math.sign(delta) * stepPx, behavior: "smooth" });
        return;
      }
      setScrollOffset((o) => Math.max(0, Math.min(maxOffset, o + delta)));
    },
    [isDesktop, maxOffset]
  );

  const railAngleDeg = isDesktop ? RAIL_ANGLE_DESKTOP_DEG : RAIL_ANGLE_MOBILE_DEG;
  const railAngleRad = (railAngleDeg * Math.PI) / 180;

  // Dynamically size card width & overlap so all 13 sarees sit cleanly side-by-side across 1366/1536/1920
  // while smaller category slices preserve spacious boutique proportions and lock steel hooks to the brass rod
  const countShown = Math.max(1, displayPieces.length);
  const trackWidthPx = Math.min(1680, stageWidth) * 0.96;
  const overlapRatio = countShown > 9 ? 0.49 : 0.36;
  const baseWidthForRow =
    countShown > 9
      ? trackWidthPx / (1 + (countShown - 1) * (1 - overlapRatio))
      : Math.min(315, Math.max(195, trackWidthPx * 0.165));
  const slotWidthDesktop = Math.round(
    Math.min(315, trackWidthPx / (1 + Math.max(0, countShown - 1) * (1 - overlapRatio)), baseWidthForRow)
  );
  const slotOverlapDesktop = Math.round(slotWidthDesktop * overlapRatio);
  const slotStepDesktop = slotWidthDesktop - slotOverlapDesktop;
  const desktopWidthFactor =
    countShown > 9
      ? 0.96 / (1 + (countShown - 1) * (1 - overlapRatio))
      : Math.min(0.96 * 0.165, 0.96 / (1 + Math.max(0, countShown - 1) * (1 - overlapRatio)));
  const desktopSlotWidthExpr = `min(315px, ${(desktopWidthFactor * 100).toFixed(4)}cqw)`;
  const rodSlopeDropFactor = Math.tan(railAngleRad);
  const estHeightPx = isDesktop
    ? Math.round((slotWidthDesktop * 5) / 3)
    : stageWidth >= 640
      ? Math.round((266 * 5) / 3)
      : Math.round((246 * 5) / 3);
  const rodTopPx = (isDesktop ? 20 : 16) + Math.round(estHeightPx * 0.024) - 4;

  return (
    <section
      ref={sectionRef}
      aria-label="The Rail — Touch every weave"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).tagName === "INPUT" || takenOffPiece) return;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          handleSlideRail(-2);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          handleSlideRail(2);
        }
      }}
      onPointerMove={(e) => {
        const rect = sectionRef.current?.getBoundingClientRect();
        if (!rect) return;
        pointerNormX.current = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        pointerVelX.current = Math.max(-45, Math.min(45, e.movementX * 1.4));
      }}
      onPointerLeave={() => {
        pointerNormX.current = -1;
      }}
      className="relative z-[2] flex w-full flex-col justify-between overflow-hidden bg-white px-4 pt-16 pb-6 md:px-[var(--gutter)] md:pt-7 md:pb-7 focus:outline-none"
      style={{ height: "var(--section-h)", minHeight: 590 }}
    >
      {/* Top Right Heading (left on mobile, single-line right aligned on desktop matching ref 08) */}
      <div
        className="mx-auto flex w-full max-w-[1680px] justify-start md:justify-end shrink-0 transition-opacity duration-300"
        style={{ opacity: takenOffPiece ? 0 : 1 }}
      >
        <div className="text-left md:text-right max-w-3xl">
          <span className="atelier-eyebrow md:justify-end">{BRAND.sectionCopy.rail.eyebrow}</span>
          <h2 className="atelier-heading mt-1 lg:whitespace-nowrap">
            {BRAND.sectionCopy.rail.title}{" "}
            <span className="shine-word">{BRAND.sectionCopy.rail.lead}</span>
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#6f685f]">{BRAND.sectionCopy.rail.note}</p>
        </div>
      </div>

      {/* Slanted Continuous Brass Rail + Hanging Silhouettes matching ref 08 & 09 */}
      <div
        ref={railStageRef}
        className={`relative w-full min-w-0 flex-1 min-h-0 flex items-start justify-center transition-opacity duration-300 ${
          isDesktop ? "pt-5" : "pt-4"
        }`}
        style={{ opacity: takenOffPiece ? 0.24 : 1, pointerEvents: takenOffPiece ? "none" : "auto" }}
      >
        {/* Brushed Metallic Brass Rail Bar aligned cleanly through every hook inner curve */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[-4vw] h-[9px] md:h-[10px] rounded-full shadow-[0_3px_10px_rgba(21,17,13,0.18)] z-0"
          style={{
            top: `${rodTopPx}px`,
            background: "linear-gradient(180deg, #f3dc9b 0%, #bd8e33 48%, #6d4c13 100%)",
            transformOrigin: "50% 50%",
            transform: `rotate(${railAngleDeg}deg)`,
          }}
        />

        {/* Soft studio floor ambient band beneath lower drape hems */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 bottom-[7%] md:bottom-[9%] h-14 rounded-full"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(21,17,13,0.14) 0%, rgba(21,17,13,0.04) 48%, rgba(21,17,13,0) 80%)",
          }}
        />

        {/* Hanging Cloth Garments */}
        <div
          ref={railScrollerRef}
          onScroll={syncMobileScrollBounds}
          onPointerDown={(e) => {
            dragStartRef.current = { x: e.clientX, y: e.clientY };
            didDragRef.current = false;
          }}
          onPointerMove={(e) => {
            if (!dragStartRef.current) return;
            const dx = e.clientX - dragStartRef.current.x;
            const dy = e.clientY - dragStartRef.current.y;
            if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
              didDragRef.current = true;
            }
          }}
          onPointerUp={(e) => {
            if (dragStartRef.current && maxOffset > 0 && isDesktop) {
              const dx = e.clientX - dragStartRef.current.x;
              if (Math.abs(dx) > 65) {
                setScrollOffset((o) =>
                  dx < 0 ? Math.min(maxOffset, o + 2) : Math.max(0, o - 2)
                );
              }
            }
            dragStartRef.current = null;
            window.setTimeout(() => {
              didDragRef.current = false;
            }, 60);
          }}
          className={`relative z-10 flex w-full max-w-[1680px] items-start px-4 pb-10 scrollbar-none ${
            isDesktop
              ? "justify-center overflow-visible px-2 pb-0"
              : "justify-start overflow-x-auto"
          }`}
          style={{
            touchAction: "pan-y pan-x",
            ...(isDesktop ? { containerType: "inline-size" as const } : {}),
          }}
        >
          {displayPieces.map((piece, idx) => {
            const centerRelIdx = idx - (displayPieces.length - 1) / 2;
            // Align each slot's hook crown strictly along the centered slanted brass rod
            const slotSlopeDrop = isDesktop
              ? centerRelIdx * slotStepDesktop * rodSlopeDropFactor
              : 0;
            const slopeOffsetPx = slotSlopeDrop;

            return (
              <RailGarmentButton
                key={piece.id}
                piece={piece}
                slopeOffsetPx={slopeOffsetPx}
                overlapZIndex={10 + idx}
                slotWidthPx={isDesktop ? desktopSlotWidthExpr : undefined}
                slotMarginLeftPx={
                  isDesktop
                    ? idx === 0
                      ? "0px"
                      : `calc(${desktopSlotWidthExpr} * -${overlapRatio})`
                    : undefined
                }
                loading="eager"
                fetchPriority="low"
                attachButtonRef={(el) => {
                  garmentDomRefs.current[piece.id] = el;
                }}
                onSelect={() => openPiece(piece)}
              />
            );
          })}
        </div>
      </div>

      {/* Bottom Category Filter Bar with Counts */}
      <RailCategoryBar
        activeCategory={activeCategory}
        hidden={Boolean(takenOffPiece)}
        canSlideLeft={isDesktop ? clampedOffset > 0 : mobileScrollBounds.left}
        canSlideRight={isDesktop ? clampedOffset < maxOffset : mobileScrollBounds.right}
        onSelectCategory={selectCategory}
        onSlide={handleSlideRail}
      />

      {/* Taken-Off Garment Inspection Showcase matching ref 09 */}
      {takenOffPiece && (
        <RailInspectionModal
          piece={takenOffPiece}
          activeIndex={activeIndexInCategory}
          totalInCategory={visiblePieces.length}
          frontSide={frontSide}
          selectedSize={selectedSize}
          sizeHelpOpen={sizeHelpOpen}
          addedPulse={addedPulse}
          isWishlisted={isWishlisted}
          onChangeSide={setFrontSide}
          onSelectSize={setSelectedSize}
          onToggleSizeHelp={() => setSizeHelpOpen((v) => !v)}
          onAddToBag={handleAddTakenOff}
          onToggleWishlist={() =>
            toggleWishlist({
              productId: takenOffPiece.productId,
              slug: takenOffPiece.slug,
              name: takenOffPiece.name,
              category: takenOffPiece.kindLabel,
              pricePaise: takenOffPiece.pricePaise,
              image: takenOffPiece.frontImage,
            })
          }
          onStep={stepTakenOff}
          onClose={closeModal}
        />
      )}
    </section>
  );
}

"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BRAND } from "@/config/brand";
import { AruviCrest, AruviGiantWordmark } from "./AruviCrest";

export interface OpeningCurtainProps {
  crestTargetRef: React.RefObject<HTMLDivElement | null>;
  onComplete: () => void;
}

const SESSION_KEY = "aruvi-opening-played-v1";

/**
 * Stitched Brand Opening & Falling Scarlet Silk Loader (Refs 02 & 15)
 * Sequence (~4s on first visit):
 * 1. White screen -> red thread draws the ARUVI crest outline
 * 2. Deep kumkum plaque snaps open, 5 letters throw in sequentially, "ESTD" + 1952 reel roll up, lotus seal stamps
 * 3. Scarlet brocade silk with dark ARUVI border falls in asymmetrically while crest transfers to navbar
 * 4. Silk falls away revealing the live pre-warmed Hero underneath
 * Includes immediate Skip, deep-link/repeat bypass, hard 5s ceiling, and reduced-motion still presentation.
 */
export function OpeningCurtain({ crestTargetRef, onComplete }: OpeningCurtainProps) {
  const [visible, setVisible] = useState(true);
  const [phase, setPhase] = useState<
    "stitch" | "open" | "letters" | "seal" | "curtain" | "drop" | "done"
  >("stitch");
  const [stitchProgress, setStitchProgress] = useState(0);
  const [revealedLetters, setRevealedLetters] = useState(0);
  const [yearTick, setYearTick] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [flyTransform, setFlyTransform] = useState<{ x: number; y: number; scale: number } | null>(
    null
  );

  const crestWrapperRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);

  const finishOpening = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Ignore storage failures
    }
    setPhase("done");
    setVisible(false);
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const forceReplay = params.get("replay") === "1";
    const skipDirect = Boolean(window.location.hash) || params.get("skip") === "1";

    let alreadyPlayed = false;
    try {
      alreadyPlayed = sessionStorage.getItem(SESSION_KEY) === "1";
    } catch {
      alreadyPlayed = false;
    }

    if ((alreadyPlayed || skipDirect) && !forceReplay) {
      finishOpening();
      return;
    }

    let raf = 0;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      raf = requestAnimationFrame(() => {
        setReducedMotion(true);
        setStitchProgress(1);
        setRevealedLetters(5);
        setYearTick(5);
        setPhase("seal");
      });
      const t = window.setTimeout(finishOpening, 600);
      return () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(t);
      };
    }

    const hardTimeout = window.setTimeout(finishOpening, 5000);

    import("gsap")
      .then(({ default: gsap }) => {
        if (crestWrapperRef.current && !finishedRef.current) {
          gsap.fromTo(
            crestWrapperRef.current,
            { scale: 0.94 },
            { scale: 1, duration: 0.72, ease: "power3.out" }
          );
        }
      })
      .catch(() => {});

    // Step 1: Red needle thread stitches perimeter
    const start = performance.now();
    const stitchLoop = (now: number) => {
      const p = Math.min(1, (now - start) / 760);
      setStitchProgress(p);
      if (p < 1) {
        raf = requestAnimationFrame(stitchLoop);
      }
    };
    raf = requestAnimationFrame(stitchLoop);

    const tOpen = window.setTimeout(() => setPhase("open"), 760);

    const letterTimers: number[] = [];
    for (let i = 1; i <= 5; i++) {
      letterTimers.push(
        window.setTimeout(() => {
          setPhase("letters");
          setRevealedLetters(i);
          setYearTick(i);
        }, 900 + i * 145)
      );
    }

    const tSeal = window.setTimeout(() => {
      setPhase("seal");
      setYearTick(5);
    }, 1780);

    const tCurtain = window.setTimeout(() => {
      setPhase("curtain");
      const from = crestWrapperRef.current?.getBoundingClientRect();
      const to = crestTargetRef.current?.getBoundingClientRect();
      if (from && to && from.width > 0 && to.width > 0) {
        const dx = to.left + to.width / 2 - (from.left + from.width / 2);
        const dy = to.top + to.height / 2 - (from.top + from.height / 2);
        const scale = to.width / from.width;
        setFlyTransform({ x: dx, y: dy, scale });
      }
    }, 2220);

    const tDrop = window.setTimeout(() => setPhase("drop"), 3200);
    const tDone = window.setTimeout(finishOpening, 3950);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(hardTimeout);
      window.clearTimeout(tOpen);
      letterTimers.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(tSeal);
      window.clearTimeout(tCurtain);
      window.clearTimeout(tDrop);
      window.clearTimeout(tDone);
    };
  }, [crestTargetRef, finishOpening]);

  if (!visible || phase === "done") return null;

  const showSilkCurtain = phase === "curtain" || phase === "drop";
  const clothOpen = phase !== "stitch";
  const showSeal = phase === "seal" || phase === "curtain" || phase === "drop";
  const displayYear =
    BRAND.establishmentYear !== null ? BRAND.establishmentYear - 5 + yearTick : null;

  return (
    <div
      role="status"
      aria-label={`Opening ${BRAND.name} Silk House`}
      data-testid="opening-curtain"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-white"
      style={{
        opacity: phase === "drop" && reducedMotion ? 0 : 1,
        transition: "opacity 0.35s ease",
      }}
    >
      {/* Red Needle & Thread Sweep */}
      {phase === "stitch" && !reducedMotion && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1000 120"
          className="pointer-events-none absolute top-1/2 left-0 right-0 -translate-y-1/2 w-full opacity-80"
        >
          <path
            d="M -20 60 Q 250 18 500 60 T 1020 60"
            fill="none"
            stroke="#8e1b2c"
            strokeWidth="2.4"
            strokeDasharray="1100"
            strokeDashoffset={Math.round((1 - stitchProgress) * 1100)}
          />
        </svg>
      )}

      {/* Falling Scarlet Kanjivaram Silk Curtain with Dark Woven ARUVI Edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex flex-col justify-end"
        style={{
          background:
            "radial-gradient(circle at 50% 25%, #c7202b 0%, #8e121e 48%, #4b0711 100%)",
          boxShadow: "0 24px 64px rgba(21, 10, 12, 0.55)",
          transform:
            phase === "curtain"
              ? "translate3d(0, 0%, 0)"
              : phase === "drop"
              ? "translate3d(0, 112%, 0)"
              : "translate3d(0, -110%, 0)",
          transition:
            phase === "drop"
              ? "transform 0.72s cubic-bezier(0.22, 1, 0.36, 1)"
              : "transform 0.8s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        <div
          className="absolute inset-0 opacity-45"
          style={{
            backgroundImage:
              "repeating-linear-gradient(90deg, rgba(0,0,0,0.32) 0%, rgba(255,255,255,0.12) 12%, rgba(0,0,0,0.28) 25%)",
          }}
        />
        <div className="relative z-10 flex items-center justify-around border-t-4 border-b-4 border-[#e2b65c] bg-[#2a060e] px-6 py-5 shadow-2xl">
          <div className="w-36 opacity-90">
            <AruviGiantWordmark />
          </div>
          <span className="text-[#e2b65c] text-lg">❖</span>
          <div className="w-36 opacity-90 hidden sm:block">
            <AruviGiantWordmark />
          </div>
          <span className="text-[#e2b65c] text-lg hidden md:inline">❖</span>
          <div className="w-36 opacity-90 hidden md:block">
            <AruviGiantWordmark />
          </div>
        </div>
      </div>

      {/* Center Crest transferring cleanly into Floating Menu target */}
      <div
        ref={crestWrapperRef}
        className="relative z-20 flex flex-col items-center"
        style={{
          transform:
            flyTransform && showSilkCurtain
              ? `translate3d(${flyTransform.x}px, ${flyTransform.y}px, 0) scale(${flyTransform.scale})`
              : "translate3d(0, 0, 0) scale(1)",
          opacity: phase === "drop" ? 0 : 1,
          transition:
            "transform 0.68s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease",
        }}
      >
        <AruviCrest
          size="opening"
          stitchProgress={stitchProgress}
          clothOpen={clothOpen}
          revealedLetters={revealedLetters}
          showSeal={showSeal}
        />

        {(displayYear || BRAND.crestSubtitle) && (
          <div
            className="mt-4 flex items-center gap-3 text-xs tracking-[0.34em] font-medium uppercase"
            style={{
              color: showSilkCurtain ? "#f4dfb1" : "#15110d",
              opacity: clothOpen ? 1 : 0,
              transform: clothOpen ? "translateY(0)" : "translateY(10px)",
              transition: "opacity 0.4s ease, transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          >
            <span>{displayYear ? `ESTD ${displayYear}` : BRAND.crestSubtitle}</span>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={finishOpening}
        data-testid="skip-opening-btn"
        className="fixed bottom-8 right-8 z-30 inline-flex items-center gap-2 rounded-full border border-[#15110d]/20 bg-white/95 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#15110d] shadow-lg transition hover:border-[#b8862f] hover:bg-[#faf8f4] focus-visible:outline-2 focus-visible:outline-[#8e1b2c] cursor-pointer"
        style={{ minHeight: 44 }}
      >
        <span>Skip opening</span>
        <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}

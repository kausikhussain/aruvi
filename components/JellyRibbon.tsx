"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { BRAND } from "@/config/brand";
import { stageCoordinator } from "@/engine/stage";
import { stepSpring, type SpringState } from "@/engine/springs";
import { useAtelierStore } from "@/store/atelierStore";

/**
 * Fixed bottom silk ticker ribbon (~54px).
 * Desktop uses a 16-node spring chain so pointer contacts ripple locally;
 * mobile drops down to pure CSS animation; global Pause halts both cleanly.
 */
export function JellyRibbon() {
  const pathname = usePathname();
  const globalPaused = useAtelierStore((s) => s.globalPaused);
  const setGlobalPaused = useAtelierStore((s) => s.setGlobalPaused);
  const [isMobile, setIsMobile] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const trackRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const wavePathRef = useRef<SVGPathElement>(null);
  const offsetRef = useRef(0);
  const pointerNormX = useRef(-1);
  const pointerPush = useRef(0);
  const springsRef = useRef<SpringState[]>(
    Array.from({ length: 16 }, () => ({ value: 0, velocity: 0 }))
  );

  useEffect(() => {
    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqMobile = window.matchMedia("(max-width: 767px)");
    const updateFlags = () => {
      setReducedMotion(mqReduce.matches);
      setIsMobile(mqMobile.matches);
    };
    updateFlags();
    mqReduce.addEventListener("change", updateFlags);
    mqMobile.addEventListener("change", updateFlags);
    return () => {
      mqReduce.removeEventListener("change", updateFlags);
      mqMobile.removeEventListener("change", updateFlags);
    };
  }, []);

  useEffect(() => {
    if (globalPaused || reducedMotion || isMobile) return;
    const container = containerRef.current;
    if (!container) return;

    return stageCoordinator.registerDomTicker({
      id: "jelly-ribbon",
      element: container,
      alwaysRun: true,
      tick: (frame, now) => {
        const dt = Math.min(0.033, frame.dt);

        const track = trackRef.current;
        if (track) {
          const halfW = track.scrollWidth / 2 || 1200;
          offsetRef.current = (offsetRef.current + dt * 46) % halfW;
          track.style.transform = `translate3d(-${offsetRef.current.toFixed(2)}px, 0, 0)`;
        }

        const nodes = springsRef.current;
        const t = now * 0.0022;
        pointerPush.current *= 0.92;

        for (let i = 0; i < nodes.length; i++) {
          const u = i / (nodes.length - 1);
          const leftVal = i > 0 ? nodes[i - 1]!.value : 0;
          const rightVal = i < nodes.length - 1 ? nodes[i + 1]!.value : 0;
          const neighborPull = (leftVal + rightVal) * 0.5;
          const wave = Math.sin(u * 10 - t) * 1.6;
          const dist = pointerNormX.current >= 0 ? Math.abs(u - pointerNormX.current) : 1;
          const impulse = Math.exp(-dist * 18) * pointerPush.current;
          const target = wave * 0.55 + neighborPull * 0.45 + impulse;
          nodes[i] = stepSpring(nodes[i]!, target, 180, 11, dt);
        }

        let d = `M 0 ${(8 + nodes[0]!.value).toFixed(1)}`;
        for (let i = 1; i < nodes.length; i++) {
          const x = ((i / (nodes.length - 1)) * 1000).toFixed(1);
          const y = (8 + nodes[i]!.value).toFixed(1);
          d += ` L ${x} ${y}`;
        }
        wavePathRef.current?.setAttribute("d", d);
      },
    });
  }, [globalPaused, reducedMotion, isMobile]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerNormX.current = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    pointerPush.current = Math.max(-7, Math.min(7, e.movementY * 0.55));
  };

  if (pathname?.startsWith("/checkout")) {
    return null;
  }

  return (
    <aside
      ref={containerRef}
      aria-label="House textile highlights"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        pointerNormX.current = -1;
      }}
      className="fixed bottom-0 left-0 right-0 z-20 flex items-center overflow-hidden select-none"
      style={{
        height: "var(--ribbon-h)",
        background: "linear-gradient(180deg, #340e1a 0%, var(--ribbon) 100%)",
        borderTop: "1px solid rgba(226, 182, 92, 0.35)",
      }}
    >
      {/* Subtle animated jelly gold rim on desktop */}
      {!isMobile && !reducedMotion && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1000 16"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -top-[7px] left-0 right-0 h-4 w-full"
        >
          <path
            ref={wavePathRef}
            d="M 0 8 L 1000 8"
            fill="none"
            stroke="rgba(226, 182, 92, 0.55)"
            strokeWidth="1.6"
          />
        </svg>
      )}

      <p className="sr-only">
        {BRAND.ribbonItems.map((item) => `${item.tag}: ${item.text}`).join(". ")}
      </p>

      <div className="flex-1 overflow-hidden pr-12" aria-hidden="true">
        <div
          ref={trackRef}
          className={`flex w-max items-center whitespace-nowrap will-change-transform ${
            isMobile && !globalPaused && !reducedMotion ? "animate-ribbon-slide" : ""
          }`}
        >
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center">
              {BRAND.ribbonItems.map((item, idx) => (
                <span
                  key={`${dup}-${idx}`}
                  className="inline-flex items-center gap-2.5 px-3 text-[12px] md:text-[13px] tracking-wide"
                >
                  <span className="text-[#e2b65c]" aria-hidden="true">
                    ◆
                  </span>
                  <strong className="font-bold uppercase tracking-[0.08em] text-[#e2b65c]">
                    {item.tag}
                  </strong>
                  <span className="text-[#f7efe3]/92 font-normal">{item.text}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Global automatic motion pause toggle */}
      <button
        type="button"
        onClick={() => setGlobalPaused(!globalPaused)}
        data-testid="global-motion-pause"
        aria-label={globalPaused ? "Resume automatic silk motion" : "Pause automatic silk motion"}
        aria-pressed={globalPaused}
        className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#e2b65c]/45 bg-[#1b070d]/90 text-[#e2b65c] text-xs hover:bg-[#3a121d] focus-visible:outline-2 focus-visible:outline-[#e2b65c] cursor-pointer"
      >
        {globalPaused ? "▶" : "❚❚"}
      </button>
    </aside>
  );
}

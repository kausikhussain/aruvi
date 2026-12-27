"use client";

import React, { useRef } from "react";
import type { BridalLook } from "@/content/schemas";
import { isApprovedMediaPath } from "@/content/shotRequests";
import { versionedAvifUrl, versionedMediaUrl } from "@/lib/mediaVersion";
import { BRIDAL_LAMP_X_DESKTOP } from "./bridalCorridorScene";

/**
 * Perspective height curve measured from 05-Lamps/Desktop-Seven-Unlit.png (2160x1080):
 * outer foreground lamps stand tallest while the center lamp sits modestly scaled in front
 * of the bride's pleated silk skirt.
 */
const DESKTOP_LAMP_HEIGHT_CLASSES = [
  "md:h-[172px] xl:h-[205px]",
  "md:h-[150px] xl:h-[178px]",
  "md:h-[126px] xl:h-[150px]",
  "md:h-[98px] xl:h-[116px]",
  "md:h-[126px] xl:h-[150px]",
  "md:h-[150px] xl:h-[178px]",
  "md:h-[172px] xl:h-[205px]",
] as const;

export interface BridalLampRowProps {
  looks: readonly BridalLook[];
  litLamps: readonly boolean[];
  anyLit: boolean;
  activeLamp: number;
  nearViewport?: boolean;
  onIgnite: (idx: number) => void;
}

/**
 * Seven independently focusable antique brass kutthuvilakku oil lamps across the mandapa floor.
 * Shares one accessible DOM button set across mobile grid and desktop perspective positioning.
 */
export function BridalLampRow({
  looks,
  litLamps,
  anyLit,
  activeLamp,
  nearViewport = false,
  onIgnite,
}: BridalLampRowProps) {
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasRealLamps =
    isApprovedMediaPath("/media/bridal/lamp.webp") &&
    isApprovedMediaPath("/media/bridal/lamp-lit.webp");

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = (idx + 1) % looks.length;
      onIgnite(next);
      btnRefs.current[next]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = (idx - 1 + looks.length) % looks.length;
      onIgnite(prev);
      btnRefs.current[prev]?.focus();
    }
  };

  return (
    <div
      className="relative z-20 mx-auto grid w-full max-w-[420px] grid-cols-7 items-end gap-0.5 pb-1 md:block md:h-[205px] md:max-w-[1680px] md:pb-0 xl:h-[225px] shrink-0"
      role="group"
      aria-label="Seven bridal brass lamps"
    >
      {looks.map((bride, idx) => {
        const lit = litLamps[idx] ?? false;
        const isCurrent = anyLit && activeLamp === idx;
        const xPct = BRIDAL_LAMP_X_DESKTOP[idx] ?? 50;
        const hCls = DESKTOP_LAMP_HEIGHT_CLASSES[idx] ?? "md:h-[150px]";

        return (
          <button
            key={bride.id}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            onClick={() => onIgnite(idx)}
            onFocus={() => onIgnite(idx)}
            onMouseEnter={() => onIgnite(idx)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            aria-label={`Light lamp ${idx + 1} of 7 — ${bride.name}`}
            aria-pressed={lit}
            data-testid={`bridal-lamp-${idx}`}
            style={{ "--lamp-x": `${xPct}%` } as React.CSSProperties}
            className="group relative flex h-[74px] min-w-[44px] items-end justify-center px-0.5 pt-2 pb-1 md:h-auto md:absolute md:bottom-0 md:[left:var(--lamp-x)] md:-translate-x-1/2 md:px-2 md:pt-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e2b65c] rounded-xl"
          >
            {/* Soft Warm Ground Halo beneath Lit Pedestal */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 h-3.5 w-14 md:w-20 rounded-full blur-md transition-opacity duration-500"
              style={{
                opacity: lit ? 0.65 : 0,
                background: "radial-gradient(ellipse, rgba(255,184,66,0.75) 0%, transparent 72%)",
              }}
            />

            {hasRealLamps ? (
              <div
                className={`relative h-full w-auto ${hCls} aspect-[560/984] transition-transform duration-300`}
                style={{
                  transform: isCurrent ? "translateY(-4px) scale(1.04)" : "scale(1)",
                }}
              >
                <picture className="contents">
                  {versionedAvifUrl("/media/bridal/lamp.webp") && (
                    <source
                      srcSet={versionedAvifUrl("/media/bridal/lamp.webp")!}
                      type="image/avif"
                    />
                  )}
                  <img
                    src={versionedMediaUrl("/media/bridal/lamp.webp")}
                    alt=""
                    aria-hidden="true"
                    loading={nearViewport ? "eager" : "lazy"}
                    decoding="async"
                    className="h-full w-full object-contain transition-opacity duration-300"
                    style={{ opacity: lit ? 0 : 0.72 }}
                  />
                </picture>
                <picture className="contents">
                  {versionedAvifUrl("/media/bridal/lamp-lit.webp") && (
                    <source
                      srcSet={versionedAvifUrl("/media/bridal/lamp-lit.webp")!}
                      type="image/avif"
                    />
                  )}
                  <img
                    src={versionedMediaUrl("/media/bridal/lamp-lit.webp")}
                    alt=""
                    aria-hidden="true"
                    loading={nearViewport || lit ? "eager" : "lazy"}
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-contain transition-opacity duration-300"
                    style={{
                      opacity: lit ? 1 : 0,
                      filter: isCurrent
                        ? "drop-shadow(0 0 20px rgba(255,190,82,0.85))"
                        : "drop-shadow(0 0 11px rgba(255,178,60,0.52))",
                    }}
                  />
                </picture>
                <picture className="contents">
                  {versionedAvifUrl("/media/bridal/flames-overlay.webp") && (
                    <source
                      srcSet={versionedAvifUrl("/media/bridal/flames-overlay.webp")!}
                      type="image/avif"
                    />
                  )}
                  <img
                    src={versionedMediaUrl("/media/bridal/flames-overlay.webp")}
                    alt=""
                    aria-hidden="true"
                    loading={nearViewport || lit ? "eager" : "lazy"}
                    decoding="async"
                    className="pointer-events-none absolute inset-0 h-full w-full object-contain transition-transform duration-300 motion-reduce:transition-none"
                    style={{
                      opacity: lit ? (isCurrent ? 1 : 0.85) : 0,
                      transform: lit && isCurrent ? "scale(1.06)" : "scale(1)",
                    }}
                  />
                </picture>
              </div>
            ) : (
              <span className="text-xs text-[#f2cf75]">{idx + 1}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

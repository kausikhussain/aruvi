"use client";

import React, { useEffect, useRef } from "react";
import { RAIL_CATEGORIES, getRailCategoryCount } from "@/content/rail";
import type { RailCategory } from "@/content/schemas";

export interface RailCategoryBarProps {
  activeCategory: RailCategory;
  hidden: boolean;
  canSlideLeft: boolean;
  canSlideRight: boolean;
  onSelectCategory: (cat: RailCategory) => void;
  onSlide: (delta: number) => void;
}

/**
 * Floating white boutique category switcher bar with live inventory counts and rail pager controls.
 */
export function RailCategoryBar({
  activeCategory,
  hidden,
  canSlideLeft,
  canSlideRight,
  onSelectCategory,
  onSlide,
}: RailCategoryBarProps) {
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    const strip = stripRef.current;
    const btn = activeBtnRef.current;
    if (!strip || !btn) return;
    // Scroll ONLY the horizontal category strip — never call element.scrollIntoView() which scrolls window vertically to #rail on load
    const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth);
    if (maxScroll <= 0) {
      mountedRef.current = true;
      return;
    }
    const targetLeft = Math.max(
      0,
      Math.min(maxScroll, btn.offsetLeft - (strip.clientWidth - btn.clientWidth) / 2)
    );
    strip.scrollTo({
      left: targetLeft,
      behavior: mountedRef.current ? "smooth" : "auto",
    });
    mountedRef.current = true;
  }, [activeCategory]);

  return (
    <div
      className="mx-auto flex w-full max-w-[1260px] items-center justify-center gap-2 shrink-0 transition-opacity duration-300"
      style={{ opacity: hidden ? 0 : 1, pointerEvents: hidden ? "none" : "auto" }}
    >
      <div
        role="group"
        aria-label="Filter pieces on the rail"
        className="flex items-center gap-1 md:gap-1.5 rounded-full border border-[#15110d]/10 bg-white/95 px-2 md:px-2.5 py-1.5 shadow-[0_10px_28px_rgba(21,17,13,0.08)] max-w-full"
      >
        <button
          type="button"
          disabled={!canSlideLeft}
          onClick={() => onSlide(-2)}
          aria-label="Slide rail left"
          data-testid="rail-slide-left"
          className="icon-circle-btn !w-9 !h-9 shrink-0 disabled:opacity-35 cursor-pointer"
        >
          ←
        </button>

        <div ref={stripRef} className="flex min-w-0 flex-1 items-center gap-1 md:gap-1.5 overflow-x-auto scrollbar-none">
          {RAIL_CATEGORIES.map((cat) => {
            const count = getRailCategoryCount(cat);
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                ref={active ? activeBtnRef : undefined}
                type="button"
                onClick={() => onSelectCategory(cat)}
                aria-pressed={active}
                data-testid={`rail-cat-${cat.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 md:px-3.5 py-1.5 md:py-2 text-xs font-medium transition cursor-pointer"
                style={{
                  minHeight: 36,
                  background: active ? "#8e1b2c" : "transparent",
                  color: active ? "#ffffff" : "#15110d",
                }}
              >
                <span>{cat}</span>
                <span
                  className="text-[11px] tabular-nums"
                  style={{ opacity: active ? 0.85 : 0.55 }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!canSlideRight}
          onClick={() => onSlide(2)}
          aria-label="Slide rail right"
          data-testid="rail-slide-right"
          className="icon-circle-btn !w-9 !h-9 shrink-0 disabled:opacity-35 cursor-pointer"
        >
          →
        </button>
      </div>
    </div>
  );
}

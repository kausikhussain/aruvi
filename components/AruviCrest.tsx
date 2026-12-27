"use client";

import React from "react";
import { BRAND } from "@/config/brand";

/**
 * Original custom calligraphic vector paths for A R U V I (5 letters, 760 x 150 viewBox)
 * inspired by the swept serif crest & footer embroidery silhouettes.
 * Each letter renders independently so the stitched opening and scroll reveal animate cleanly.
 */
export const ARUVI_LETTER_PATHS: readonly {
  readonly char: string;
  readonly d: string;
  readonly tx: number;
}[] = [
  // A with sweeping left foot & peaked apex
  {
    char: "A",
    tx: 12,
    d: "M 54 14 L 74 14 L 122 118 C 127 128 133 132 142 134 L 96 134 C 103 131 104 124 100 116 L 88 92 L 42 92 L 31 116 C 27 125 30 131 40 134 L 2 134 C 12 131 18 124 23 114 Z M 48 80 L 82 80 L 64 40 Z",
  },
  // R with tall ascender & sweeping traditional diagonal flourish
  {
    char: "R",
    tx: 158,
    d: "M 6 18 L 62 18 C 90 18 106 32 106 52 C 106 68 94 79 75 83 L 106 118 C 115 129 124 134 138 136 L 94 136 C 85 130 78 120 71 109 L 54 85 L 34 85 L 34 114 C 34 124 38 131 48 134 L 6 134 C 16 131 18 124 18 114 L 18 38 C 18 28 16 21 6 18 Z M 34 30 L 34 73 L 58 73 C 76 73 86 64 86 52 C 86 38 76 30 58 30 Z",
  },
  // U with sweeping upper-left horn flare
  {
    char: "U",
    tx: 298,
    d: "M 4 20 L 42 20 C 34 23 32 30 32 40 L 32 88 C 32 110 46 122 68 122 C 90 122 104 110 104 86 L 104 42 C 104 28 112 18 126 12 C 118 24 118 36 118 48 L 118 88 C 118 122 96 138 66 138 C 34 138 14 120 14 88 L 14 40 C 14 30 12 23 4 20 Z",
  },
  // V with sweeping high top-right curl
  {
    char: "V",
    tx: 438,
    d: "M 4 20 L 48 20 C 38 23 38 30 42 40 L 72 112 L 102 42 C 107 30 112 20 126 14 C 118 26 112 40 106 54 L 70 138 L 58 138 L 20 42 C 16 32 14 23 4 20 Z",
  },
  // I with sweeping peacock top finial hook
  {
    char: "I",
    tx: 576,
    d: "M 8 28 C 16 14 32 12 42 20 L 62 20 C 50 23 48 30 48 40 L 48 114 C 48 124 50 131 62 134 L 18 134 C 28 131 30 124 30 114 L 30 42 C 30 31 24 27 16 30 C 11 32 8 32 8 28 Z",
  },
];

// Bracketed cusped temple cartouche silhouette matching 02-logo-silk.jpg
const PLAQUE_OUTLINE_D =
  "M 160 8 C 176 20 202 22 252 22 L 266 22 C 276 22 284 30 286 42 C 288 54 296 62 308 66 C 296 70 288 78 286 90 C 284 102 276 110 266 110 L 252 110 C 202 110 176 112 160 124 C 144 112 118 110 68 110 L 54 110 C 44 110 36 102 34 90 C 32 78 24 70 12 66 C 24 62 32 54 34 42 C 36 30 44 22 54 22 L 68 22 C 118 22 144 20 160 8 Z";

const PLAQUE_INNER_D =
  "M 160 15 C 175 25 198 28 248 28 L 261 28 C 269 28 275 34 277 44 C 279 53 285 61 296 66 C 285 71 279 79 277 88 C 275 98 269 104 261 104 L 248 104 C 198 104 175 107 160 117 C 145 107 122 104 72 104 L 59 104 C 51 104 45 98 43 88 C 41 79 35 71 24 66 C 35 61 41 53 43 44 C 45 34 51 28 59 28 L 72 28 C 122 28 145 25 160 15 Z";

export interface AruviCrestProps {
  className?: string;
  size?: "badge" | "opening";
  stitchProgress?: number;
  clothOpen?: boolean;
  revealedLetters?: number;
  showSeal?: boolean;
  editionText?: string;
}

export const AruviCrest = React.forwardRef<SVGSVGElement, AruviCrestProps>(
  function AruviCrest(
    {
      className = "",
      size = "badge",
      stitchProgress = 1,
      clothOpen = true,
      revealedLetters = 5,
      showSeal = false,
      editionText = BRAND.crestSubtitle,
    },
    ref
  ) {
    const dashTotal = 920;
    const dashOffset = Math.max(0, (1 - Math.max(0, Math.min(1, stitchProgress))) * dashTotal);

    return (
      <svg
        ref={ref}
        viewBox="0 0 320 132"
        role="img"
        aria-label={editionText ? `${BRAND.name} ${editionText}` : BRAND.name}
        className={className}
        style={
          size === "badge"
            ? { width: 108, height: 44, display: "block" }
            : { width: "min(74vw, 390px)", height: "auto", display: "block" }
        }
      >
        <defs>
          <linearGradient id="aruvi-plaque-red" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#9c1e31" />
            <stop offset="55%" stopColor="#7c1424" />
            <stop offset="100%" stopColor="#560d19" />
          </linearGradient>
          <linearGradient id="aruvi-gold-rim" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#b8862f" />
            <stop offset="45%" stopColor="#f3d485" />
            <stop offset="75%" stopColor="#d19d41" />
            <stop offset="100%" stopColor="#a67422" />
          </linearGradient>
          <linearGradient id="aruvi-cream-gold" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fff7e2" />
            <stop offset="58%" stopColor="#f4dfb1" />
            <stop offset="100%" stopColor="#dcb669" />
          </linearGradient>
        </defs>

        {/* Kumkum Silk Plaque Fill (snaps open on spring) */}
        <g
          style={{
            transformOrigin: "160px 66px",
            transform: clothOpen ? "scale(1)" : "scale(0.05, 0.72)",
            opacity: clothOpen ? 1 : 0,
            transition: "transform 0.55s cubic-bezier(0.22, 1.28, 0.36, 1), opacity 0.25s ease",
          }}
        >
          <path d={PLAQUE_OUTLINE_D} fill="url(#aruvi-plaque-red)" />
          <path
            d={PLAQUE_INNER_D}
            fill="none"
            stroke="url(#aruvi-gold-rim)"
            strokeWidth="1.4"
            strokeOpacity="0.88"
          />
          <path
            d="M 48 56 L 34 66 L 48 76 M 272 56 L 286 66 L 272 76"
            fill="none"
            stroke="#e2b65c"
            strokeWidth="1.2"
            strokeOpacity="0.72"
          />
        </g>

        {/* Outer Gold Rim & Stitched Perimeter Thread */}
        <path
          d={PLAQUE_OUTLINE_D}
          fill="none"
          stroke={clothOpen ? "url(#aruvi-gold-rim)" : "#8e1b2c"}
          strokeWidth={clothOpen ? "3" : "2.4"}
          strokeDasharray={stitchProgress < 1 ? `${dashTotal}` : undefined}
          strokeDashoffset={stitchProgress < 1 ? dashOffset : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Custom Vector ARUVI Letterforms (thrown in sequentially) */}
        <g transform="translate(50, 34) scale(0.325, 0.395)">
          {ARUVI_LETTER_PATHS.map((letter, idx) => {
            const visible = idx < revealedLetters;
            return (
              <path
                key={`${letter.char}-${idx}`}
                d={letter.d}
                transform={`translate(${letter.tx}, 0)`}
                fill="url(#aruvi-cream-gold)"
                style={{
                  transformOrigin: "center",
                  opacity: visible ? 1 : 0,
                  transformBox: "fill-box",
                  transition: "opacity 0.28s ease, transform 0.42s cubic-bezier(0.16, 1, 0.3, 1)",
                }}
              />
            );
          })}
        </g>

        {/* Stamped Lotus Seal (matching 02-logo-silk.jpg opening reveal) */}
        {showSeal && (
          <g transform="translate(274, 24)" aria-hidden="true">
            <circle cx="0" cy="0" r="14" fill="#8e1b2c" stroke="#f7e2a4" strokeWidth="1.8" />
            <path
              d="M 0 -8 C 3.5 -3.5 3.5 2.5 0 6 C -3.5 2.5 -3.5 -3.5 0 -8 Z M -1 4 C -6 2 -9 -1 -8 -5 C -4 -4 -2 -1 -1 4 Z M 1 4 C 6 2 9 -1 8 -5 C 4 -4 2 -1 1 4 Z"
              fill="#fff3d1"
            />
          </g>
        )}
      </svg>
    );
  }
);

export interface AruviGiantWordmarkProps {
  className?: string;
  revealProgress?: number;
}

/**
 * Giant satin-stitched gold ARUVI wordmark for the Footer ("The last silk")
 * and border selvedge, with subtle weft-rib pattern and weave drop shadow.
 */
export function AruviGiantWordmark({
  className = "",
  revealProgress = 1,
}: AruviGiantWordmarkProps) {
  const clamped = Math.max(0, Math.min(1, revealProgress));

  return (
    <svg
      viewBox="-16 -10 690 166"
      role="img"
      aria-label={BRAND.name}
      className={className}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="aruvi-woven-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#d9aa52" />
          <stop offset="30%" stopColor="#fae09d" />
          <stop offset="65%" stopColor="#c99535" />
          <stop offset="100%" stopColor="#f5d482" />
        </linearGradient>
        <pattern id="aruvi-weft-ribbing" width="8" height="4" patternUnits="userSpaceOnUse">
          <rect width="8" height="2" fill="rgba(255,255,255,0.16)" />
          <rect y="2" width="8" height="2" fill="rgba(60,25,8,0.16)" />
        </pattern>
        <filter id="aruvi-wordmark-shadow" x="-4%" y="-6%" width="108%" height="116%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#180408" floodOpacity="0.48" />
        </filter>
      </defs>

      <g filter="url(#aruvi-wordmark-shadow)">
        {ARUVI_LETTER_PATHS.map((letter, idx) => {
          const threshold = idx / ARUVI_LETTER_PATHS.length;
          const letterOpacity = Math.max(0, Math.min(1, (clamped - threshold * 0.72) / 0.28));
          const yLift = (1 - letterOpacity) * 14;
          return (
            <g
              key={`giant-${letter.char}-${idx}`}
              transform={`translate(${letter.tx}, ${yLift})`}
              style={{ opacity: letterOpacity }}
            >
              <path d={letter.d} fill="url(#aruvi-woven-gold)" />
              <path d={letter.d} fill="url(#aruvi-weft-ribbing)" />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

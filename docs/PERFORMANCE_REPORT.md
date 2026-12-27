# Performance & Bundle Report — ARUVI Digital Silk Atelier

All figures below come strictly from direct post-transformation measurements against the compiled `next start` production build (`Next.js 16.5.3` Turbopack).

## 1. Initial & Dynamic Bundle Footprint (`node scripts/check-bundle.mjs`)

- **Initial HTML JavaScript payload total**: `274.7 KB gzip`
- **Lazy Section & 3D Isolation**:
  - Core React / Runtime chunks (`react-dom` `70.6 KB`, `3djg96afsexfo.js` `45.5 KB`, `0cz1d0mv5g_q7.js` `38.7 KB`, smaller runtime shims `3.4–7.0 KB`)
  - Shared `three` chunk split cleanly (`9.0 KB` + shared Three/`JellyRibbon` chunk `11.4 KB` + `LoomSection` chunk `5.6 KB`)
  - `zod` / `zustand` store chunk: `20.7 KB`
  - Individual lazy section bundles (`4.5–6.9 KB` each: `SixMoods`, `FullLook`, `EndlessSaree`, `Catalogue`, `Rail`, `Films`, `BridalCorridor`, `Footer`)

## 2. Measured Chromium Production Load & Core Web Vitals (`1440x900`, `http://127.0.0.1:3001/?skip=1`)

Measured via headless Chromium (`--use-gl=angle --use-angle=swiftshader`, CPU software WebGL emulation) using `PerformanceObserver`:

- **TTFB**: `8.3 ms`
- **DOMContentLoaded**: `68 ms`
- **Document Load**: `191.3 ms` (`26.5 KB` HTML document transfer)
- **FCP**: `3532 ms` (elevated on headless CPU SwiftShader because GLSL hero shader compilation & initial frame draw run on CPU rather than hardware GPU)
- **LCP**: `3532 ms`
- **CLS (across full 10-section scroll traversal to footer)**: `0.0024`
- **Active `<canvas>` count in DOM**: `1` (unified scissor-clipped `StageCoordinator` canvas)
- **Hero swatch click-to-double-rAF settle delay**: `1628.4 ms` under concurrent headless CPU SwiftShader + below-the-fold prefetch activity (`118` total resources transferred across page exploration: `2465.2 KB` total — `847 KB` prefetched `<Link>` routes, `654.6 KB` images, `378 KB` JS, `215.7 KB` video previews, `199.9 KB` CSS, `169.7 KB` fetch requests).

## 3. Fast Scroll & Scheduler Telemetry

- **Unified Scheduler**: `StageCoordinator` manages both WebGL scissor scenes (`hero`, `bridal`, `loom`) and DOM/Verlet tickers (`moods`, `catalogue`, `rail`, `ribbon`) behind a shared `IntersectionObserver` (`120px` root margin), visibility pause handler, and OS reduced-motion toggle (`getSchedulerStats()`).
- **Reduced-Motion / No-WebGL Fallback Fast Scroll (`?skip=1&nowebgl=1`, `tests/e2e/atelier.spec.ts`)**: Over `48` scripted full-page scroll frames on Chromium (`medianMs: 159.7 ms`, `p95Ms: 382 ms` in software Chromium CI).
- **DPR Quality Governor**: Bounded dynamically between `1.0` and `min(devicePixelRatio, 2)` across rolling frame windows.

> Hardware GPU and low-end mobile Safari FPS figures are **not** measured on this Windows headless workstation (`docs/KNOWN_LIMITATIONS.md`).

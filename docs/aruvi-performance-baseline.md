# ARUVI — Production Performance Baseline

**Captured:** `2026-12-26T15:03:54.757Z`  
**Git Baseline Commit:** `addcbf3` (production build served via `next start -p 3000`)  
**Tooling & Environment:** Playwright Chromium CDP (`Performance`, `DOM`, `Network`, `PerformanceObserver` for FCP/LCP/CLS/LongTasks/TBT, rAF scroll cadence, and synthetic user interactions). `lighthouse` CLI is not installed in `PATH` on this Windows host, so all core web vitals, network waterfalls, CDP task/layout counters, and scroll timings were measured directly against the running production Next.js `16.5.3` server.

---

## 1. Benchmark Summary (Before Optimization)

| Metric | Desktop (`1920x1080`, 1x CPU) | Laptop (`1366x768`, 1x CPU) | Mobile (`390x844`, 4x CPU) |
|---|---:|---:|---:|
| **TTFB** | `126 ms` | `19 ms` | `15 ms` |
| **DOM Interactive** | `216 ms` | `409 ms` | `1,005 ms` |
| **Load Event** | `498 ms` | `412 ms` | `1,113 ms` |
| **FCP** | *not buffered before observer* (`null`) | `700 ms` | `600 ms` |
| **LCP** | *not buffered before observer* (`null`) | `700 ms` (`hero-02.webp`) | `600 ms` (`hero-02.webp`) |
| **CLS** | `0` | `0.0102` | `0.0381` |
| **TBT (Initial)** | `3,110 ms` (`3` long tasks) | `1,925 ms` (`9` long tasks) | `3,223 ms` (`16` long tasks) |
| **Initial Requests (`scrollY = 0`)** | `107` requests | `122` requests | `117` requests |
| **Initial Transfer (`scrollY = 0`)** | **`14,674.4 KB`** | **`14,897.8 KB`** | **`14,923.5 KB`** |
| **Initial Image Requests / KB** | `79` imgs / `14,195.3 KB` | `79` imgs / `14,195.3 KB` | `80` imgs / `14,233.4 KB` |
| **Initial JS Script Requests / KB** | `23` files / `291.1 KB` | `26` files / `476.0 KB` | `25` files / `469.8 KB` |
| **Initial Font / CSS KB** | `131.9 KB` / `16.2 KB` | `131.9 KB` / `16.2 KB` | `131.9 KB` / `16.2 KB` |
| **Full-Scroll Requests / Transfer** | `180` / `19,162.4 KB` | `180` / `19,593.7 KB` | `156` / `19,094.6 KB` |
| **Scroll rAF Median / p95 Frame** | `465.2 ms` / `1,159.7 ms` | `284.6 ms` / `597.2 ms` | `69.4 ms` / `201.4 ms` |
| **Scroll Dropped Frames (>33 ms)** | `10 / 12` | `10 / 12` | `22 / 28` |
| **Hero Swatch Switch Latency** | `341.5 ms` | `394.8 ms` | `126.0 ms` |
| **Catalogue Filter Latency** | `2,275.6 ms` | `1,353.5 ms` | `99.3 ms` |
| **JS Heap (Before → After Scroll)** | `8.02 MB → 12.76 MB` | `9.43 MB → 16.09 MB` | `10.17 MB → 14.37 MB` |
| **Layout Count (Before → After Scroll)** | `9 → 61` | `88 → 139` | `28 → 70` |
| **Recalc Style (Before → After Scroll)** | `13 → 114` | `119 → 203` | `57 → 126` |
| **CDP Script Duration (Before → After)** | `3,104.6 ms → 14,066.8 ms` | `2,241.8 ms → 6,182.9 ms` | `3,204.8 ms → 7,156.0 ms` |
| **Console Errors** | `0` | `0` | `0` |
| **Horizontal Overflow (`overflowX`)** | `false` across `1920x1080`, `1536x864`, `1366x768`, `390x844`, `360x800` | — | — |

---

## 2. Largest Initial Off-Screen Payloads (`scrollY = 0`)

Even when landing cleanly at `#hero` (`scrollY = 0`), `79–80` images (`~14.2 MB`) are downloaded immediately:

| Asset | Transferred Size | Section | Reason Loaded Early |
|---|---:|---|---|
| `/media/endless/zari-ribbon.webp` | `626.5 KB` | `#endless` | `StageCoordinator` eagerly prepares scenes within `1.8 * innerHeight` / mount preloads |
| `/media/bridal/bride-03.webp?v=20261226c` | `417.0 KB` | `#bridal` | `BridalArchStage` eagerly preloads all 7 high-res bridal portraits on mount |
| `/media/bridal/bride-01.webp?v=20261226c` | `401.1 KB` | `#bridal` | Eager preload on mount |
| `/media/bridal/bride-06.webp?v=20261226c` | `388.7 KB` | `#bridal` | Eager preload on mount |
| `/media/bridal/bride-02.webp?v=20261226c` | `363.6 KB` | `#bridal` | Eager preload on mount |
| `/media/bridal/bride-07.webp?v=20261226c` | `360.8 KB` | `#bridal` | Eager preload on mount |
| `/media/bridal/bride-05.webp?v=20261226c` | `354.8 KB` | `#bridal` | Eager preload on mount |
| `/media/moods/mood-02.webp?v=20261226c` | `347.4 KB` | `#moods` | Eager `<img loading="eager">` + below-fold arch preload |
| `/media/moods/mood-05.webp?v=20261226c` | `331.0 KB` | `#moods` | Eager `<img loading="eager">` |
| `/media/moods/mood-06.webp?v=20261226c` | `318.4 KB` | `#moods` | Eager `<img loading="eager">` |
| `/media/moods/mood-01.webp?v=20261226c` | `314.8 KB` | `#moods` | Eager `<img loading="eager">` |
| `/media/hero/hero-04.webp?v=20261226c` | `305.1 KB` | `#hero` | Synchronous preload of all 8 hero looks at mount |

*Note:* `public/media` already contains `361` compressed web assets (`55.67 MB` across `sarees`, `films`, `pieces`, `bridal`, `endless`, `hero`, `moods`, `rail`, `looks`, `textures`), including `.avif` siblings for product/look assets, yet `components/MediaSlot.tsx` and Bridal components render `<img src="*.webp">` exclusively without `<picture><source type="image/avif" />` negotiation.

---

## 3. Root Causes Identified in Source Audit

1. **Image Format & Priority Waste:** `<MediaSlot>` (`components/MediaSlot.tsx`) and Bridal components always serve `.webp` and omit `.avif` `<picture>` sources, `decoding="async"`, and `fetchPriority="high"` for the active hero portrait. Below-the-fold modules (`HeroSection` inactive swatches, `FullLookSection` looks + pieces, `BridalArchStage` 7 portraits, `CatalogueSection` arc/list items) preload or mark images `loading="eager"` immediately on mount.
2. **60 Hz React State Re-Renders on Scroll &Ticker:**
   - `components/JellyRibbon.tsx` updates React state (`setWavePath(d)`) on every rAF tick (`StageCoordinator` ticker), forcing reconciliation across the ribbon container and 18 `<span>` elements every frame.
   - `components/FloatingMenu.tsx` calls `setScrollProgress(...)` React state inside the `scroll` handler while synchronously resizing a CSS `width` property (layout + style recalculation on every scroll frame).
3. **WebGL Allocation & Disposal Overhead:**
   - `engine/stage.ts` instantiates `new this.threeMod!.Vector2()` on every frame in `drawFrame`, queries `getBoundingClientRect()` synchronously on all registered scenes per `scroll` event, and eagerly prepares Three.js scenes up to `1.8 * window.innerHeight` away.
   - `sections/loom/LoomSection.tsx` constructs `105` individual `Mesh` + `CylinderGeometry` warp thread objects and does not dispose `woodTex`, `teakMat`, `warpGeo`, `warpMats`, or timber geometries inside `disposeScene`.
4. **API Schema Input Bounding (`zod` advisory):** `npm audit --omit=dev` flags 1 direct high advisory (`zod@3.25.76`, `GHSA-mrhx-c7xc-m3w5`, upgrade to `4.6.7` is major-semver breaking). Route and storage schemas (`app/api/quote/route.ts`, `app/api/checkout/route.ts`, `store/atelierStore.ts`) currently accept unbounded arrays without explicit `.max(...)` caps.

---

## 4. Baseline Visual Reference Captures

All 50 visual state captures (10 sections × 5 viewports: `1920x1080`, `1536x864`, `1366x768`, `390x844`, `360x800`) are saved in `.tmp/perf-baseline-shots/` with `overflowX: false` across every viewport.

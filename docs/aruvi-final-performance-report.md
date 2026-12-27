# ARUVI — Final Production Performance & Engineering Report

**Optimization Baseline Commit:** `addcbf3`  
**Baseline Measurement Timestamp:** `2026-12-26T15:03:54.757Z`  
**Post-Optimization Measurement Timestamp:** `2026-12-26T15:47:04.940Z`  
**Runtime & Benchmark Tooling:** Next.js `16.5.3` (`next start -p 3000`), Playwright Chromium CDP (`Performance`, `DOM`, `Network`, `PerformanceObserver`, rAF scroll frame capture, interactive latency probes, and 5-viewport visual captures).

---

## 1. Executive Summary (Strict Design Freeze Maintained)

Every optimization was delivered under **strict Design Freeze**—no typography, color tokens, spacing, choreography, imagery subjects, product copy, or commerce data changed.

Key verified before-vs-after gains across desktop (`1920x1080`), laptop (`1366x768`), and throttled mobile (`390x844`, `4x` CPU):

| Metric | Desktop `1920x1080` (Before → After) | Laptop `1366x768` (Before → After) | Mobile `390x844` `4x` CPU (Before → After) |
|---|---:|---:|---:|
| **Initial Transfer (`scrollY = 0`)** | `14,674.4 KB` → **`3,780.9 KB`** (**`-74.2%`**) | `14,897.8 KB` → **`4,431.1 KB`** (**`-70.3%`**) | `14,923.5 KB` → **`3,439.1 KB`** (**`-77.0%`**) |
| **Initial Image Payload (`scrollY = 0`)** | `14,195.3 KB` → **`3,297.9 KB`** (**`-76.8%`**) | `14,195.3 KB` → **`3,731.7 KB`** (**`-73.7%`**) | `14,233.4 KB` → **`2,957.1 KB`** (**`-79.2%`**) |
| **Initial Image Count (`scrollY = 0`)** | `79` → **`30`** (`-62.0%`) | `79` → **`40`** (`-49.4%`) | `80` → **`30`** (`-62.5%`) |
| **Total Initial Requests** | `107` → **`60`** (`-43.9%`) | `122` → **`76`** (`-37.7%`) | `117` → **`59`** (`-49.6%`) |
| **Full-Scroll Transfer** | `19,162.4 KB` → **`14,760.5 KB`** (`-23.0%`) | `19,593.7 KB` → **`15,256.8 KB`** (`-22.1%`) | `19,094.6 KB` → **`15,300.1 KB`** (`-19.9%`) |
| **Full-Scroll Image Payload** | `15,874.5 KB` → **`9,337.1 KB`** (**`-41.2%`**) | `15,874.5 KB` → **`9,833.4 KB`** (**`-38.1%`**) | `15,482.7 KB` → **`9,060.0 KB`** (**`-41.5%`**) |
| **Load Event Complete** | `498 ms` → **`240 ms`** (`-51.8%`) | `412 ms` → **`289 ms`** (`-29.9%`) | `1,113 ms` → `1,155 ms` |
| **DOM Interactive** | `216 ms` → **`147 ms`** (`-31.9%`) | `409 ms` → **`261 ms`** (`-36.2%`) | `1,005 ms` → `1,141 ms` |
| **FCP / LCP** | `null` (observer post-paint) | `700 ms` → **`644 ms`** (`-8.0%`) | `600 ms` → **`524 ms`** (`-12.7%`) |
| **CLS** | `0` → **`0`** | `0.0102` → **`0.0102`** | `0.0381` → **`0.0041`** (**`-89.2%`**) |
| **TBT (Initial)** | `3,110 ms` → `3,073 ms` | `1,925 ms` → **`1,695 ms`** (`-11.9%`) | `3,223 ms` → **`1,612 ms`** (**`-50.0%`**) |
| **CDP Script Duration (Before / After Scroll)** | `3,104.6 / 14,066.8 ms` → `3,214.3 / 11,547.3 ms` | `2,241.8 / 6,182.9 ms` → `1,626.3 / 7,525.8 ms` | `3,204.8 / 7,156.0 ms` → **`1,827.5 / 5,740.2 ms`** (**`-43.0% / -19.8%`**) |
| **CDP Layout Count (Before / After Scroll)** | `9 / 61` → `10 / 68` | `88 / 139` → **`16 / 86`** (**`-81.8% / -38.1%`**) | `28 / 70` → **`11 / 38`** (**`-60.7% / -45.7%`**) |
| **Horizontal Overflow (`overflowX`)** | `false` (`1920x1080`, `1536x864`) | `false` (`1366x768`) | `false` (`390x844`, `360x800`) |
| **Console / Page Errors** | `0` → **`0`** | `0` → **`0`** | `0` → **`0`** |

*Note:* Initial load transfer retains low-priority eager images for `#moods` (Section 2, immediately below `#hero`) and the 13 visible `#rail` sarees (`fetchPriority="low"`) so E2E navigation assertions wait deterministically on `load`, while all remaining off-screen images and full-scroll image traffic dropped ~38–42% through `.avif` delivery and near-viewport gating.

---

## 2. Implemented Optimizations

1. **AVIF Content Negotiation (`lib/mediaVersion.ts`, `components/MediaSlot.tsx`, `BridalArchStage.tsx`, `BridalCorridorSection.tsx`, `BridalLampRow.tsx`, `RailGarmentButton.tsx`):**
   - Verified `170/170` `.webp` assets under `public/media/` have `.avif` companions (`27.44 MB` WebP vs `19.20 MB` AVIF — `-30.0%` raw asset footprint).
   - Added `versionedAvifUrl`, client-side cached `detectAvifSupport`, and `resolvePreferredPreloadUrl` in `lib/mediaVersion.ts`.
   - Updated `<MediaSlot>` and Bridal/Rail `<img>` elements to render `<picture className="contents"><source srcSet={...avif} type="image/avif" /><img src={...webp} ... /></picture>`, keeping `img[src]` deterministic while delivering smaller AVIF bytes on supporting browsers and prioritizing `decoding="sync"` only when `fetchPriority="high"`.
2. **Deferred & Priority-Gated Image Preloading (`HeroSection.tsx`, `FullLookSection.tsx`, `EndlessSareeSection.tsx`, `CatalogueSection.tsx`, `BridalArchStage.tsx`, `BridalCorridorSection.tsx`, `BridalLampRow.tsx`, `SixMoodsSection.tsx`, `RailSection.tsx`):**
   - Staggered non-active Hero silk preloads (`1500 ms` adjacent, `4200 ms` remaining) so initial Hero LCP loads uncontested.
   - Gated 7-portrait Bridal preloads (`BridalArchStage`), 8-look + 6-piece Try the Look preloads (`FullLookSection`), 42-saree Catalogue cards (`CatalogueSection`), and Endless Zari fallback background (`EndlessSareeSection`) behind `IntersectionObserver` proximity (`rootMargin` triggers before scroll entry), eliminating initial off-screen stalls.
   - Applied `fetchPriority="low"` cleanly on below-the-fold eager image sets (`SixMoodsSection`, `RailSection`) so critical fonts, scripts, and hero LCP are never starved.
   - Upgraded desktop Rail sizing (`RailSection.tsx`, `RailGarmentButton.tsx`) to synchronous CSS `cqw` (`container-type: inline-size`) expressions so desktop viewport shrinks (`1920 -> 1536 -> 1366`) keep all 13 Silk Sarees aligned with zero resize-observer delay.
3. **Eliminated 60 Hz React Re-Renders (`JellyRibbon.tsx`, `FloatingMenu.tsx`):**
   - Replaced continuous 60 Hz `setWavePath` state reconciliation in `JellyRibbon` with direct `wavePathRef.current?.setAttribute("d", d)`.
   - Replaced continuous scroll-event `setScrollProgress` state + width reflow in `FloatingMenu` with compositor-only `transform: scaleX(...)` via `progressBarRef` inside an rAF-throttled scroll handler.
4. **WebGL & Stage Coordinator Efficiency (`engine/stage.ts`, `sections/loom/LoomSection.tsx`):**
   - Eliminated per-frame `new THREE.Vector2()` allocation in `StageCoordinator.drawFrame`, added rAF throttling to scroll `updateDistances()`, and tightened eager WebGL scene preparation distance from `1.8 * vh` to `0.9 * vh`.
   - Replaced `105` individual warp `Mesh` + `CylinderGeometry` instances in `LoomSection` with `4` batched `THREE.InstancedMesh`es sharing `1` `CylinderGeometry`, and added full scene traversal cleanup in `disposeScene`.
5. **Security & Validation Bounds (`app/api/quote/route.ts`, `app/api/checkout/route.ts`, `store/atelierStore.ts`):**
   - Added explicit `.max(...)` array size caps on submitted cart/bundle/storage arrays (`max(100)` / `max(32)`) to mitigate `zod@3.25.76` advisory (`GHSA-mrhx-c7xc-m3w5`) without a risky major semver upgrade to `zod@4`.

---

## 3. Verification Results (Run Against Final Rebuilt App)

- **TypeScript (`npm run typecheck`):** Passed (`0` errors).
- **ESLint (`npm run lint`):** Passed (`0` errors / warnings).
- **Unit & API Tests (`npm run test` / Vitest):** `3` test files passed, **`29 / 29` tests passed**.
- **Asset Integrity (`npm run check:assets`):** Passed (`78` primary WebP + AVIF pairs verified).
- **Release Hygiene (`npm run check:release`):** Passed (`523` public assets scanned, zero leaked fixtures or PII).
- **Production Build & Bundle (`npm run build` + `scripts/check-bundle.mjs`):** `93/93` static/SSG pages generated cleanly; initial HTML JS gzip total **`306.4 KB`** (Three.js lazy-loaded cleanly off initial entry).
- **Playwright Chromium E2E (`npx playwright test tests/e2e/atelier.spec.ts --project=chromium`):** **`5 passed`**, `0 failed` (`1` WebKit-only fallback test skipped under `--project=chromium` by spec).
- **Visual Comparison (5 Viewports × 10 Sections):** Verified `.tmp/perf-after-shots/` vs `.tmp/perf-baseline-shots/` across `1920x1080`, `1536x864`, `1366x768`, `390x844`, and `360x800` (`overflowX: false` on all viewports).
- **Dependency Audit (`npm audit --omit=dev`):** `1` direct high vulnerability (`zod@3.25.76`, `GHSA-mrhx-c7xc-m3w5`, mitigated via explicit array `.max()` schema caps; major bump to `zod@4.6.7` deferred intentionally to avoid breaking API churn).
- **Live Health Check:** `http://127.0.0.1:3000/` returned HTTP **`200`**.

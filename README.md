<div align="center">

<br />

<img src="app/icon.svg" alt="ARUVI Crest" width="56" height="56" />

# ARUVI

### *Silk for the woven divine.*

**An interactive Indian silk atelier and spatial commerce flagship where every surface behaves like cloth.**

[![Live Storefront](https://img.shields.io/badge/Live%20Atelier-aruvi--inky.vercel.app-8E1B2C?style=for-the-badge&logo=vercel&logoColor=white)](https://aruvi-inky.vercel.app)
[![Next.js 16.5](https://img.shields.io/badge/Next.js-16.5.3-15110D?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org)
[![React 19](https://img.shields.io/badge/React-19-1C1512?style=for-the-badge&logo=react&logoColor=E2B65C)](https://react.dev)
[![Three.js WebGL](https://img.shields.io/badge/Three.js-0.180%20GLSL-B8862F?style=for-the-badge&logo=three.js&logoColor=white)](https://threejs.org)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-5.9%20Strict-2B0C15?style=for-the-badge&logo=typescript&logoColor=E2B65C)](https://www.typescriptlang.org)

<br />

[Explore Live Deployment](https://aruvi-inky.vercel.app) &nbsp;·&nbsp; [Catalogue Directory](https://aruvi-inky.vercel.app/catalogue) &nbsp;·&nbsp; [Architecture](docs/ARCHITECTURE.md) &nbsp;·&nbsp; [Performance Report](docs/aruvi-final-performance-report.md)

<br />

</div>

---

## Philosophy

**Everything on the page behaves like cloth.**

Built with Next.js App Router, React 19, custom GLSL shaders on Three.js, CSS hardware composition, and relational SQLite commerce (`node:sqlite`), **ARUVI** unifies real-time fabric simulation with real editorial photography across ten curated chapters—from a stitched velvet opening curtain to a three-silk handloom configurator—while gracefully degrading when WebGL is unavailable or `prefers-reduced-motion` is enabled.

---

## The Ten Editorial Chapters

| # | Chapter | Spatial Experience & Craft Engineering | Route / Anchor |
|:-:|:---|:---|:---|
| `01` | **Opening Curtain & Hero** | Stitched gold display headline deformed onto a custom `88×38` GLSL silk mesh (`uWarp`, `uWeft`, `uZari`, `uBorder`) with reversible touch/mouse fold wipes linking `8` single-model sarees and synchronized clip-path portraits. | [`#hero`](https://aruvi-inky.vercel.app/#hero) |
| `02` | **Six Moods** | Six pointed temple arches framing WebGL-shaded pleated silk curtains parted on click/keyboard (`ArrowLeft` / `ArrowRight`), revealing curated lifestyle plates with exclusive `Step inside` catalogue deep-links. | [`#moods`](https://aruvi-inky.vercel.app/#moods) |
| `03` | **Try the Look** | Full-length studio ensemble browser across `8` complete looks (`48` isolated jewellery, blouse, and silk packshots) featuring coordinate-anchored optical zoom, blouse sizing, and `10%` grouped bundle pricing. | [`#full-look`](https://aruvi-inky.vercel.app/#full-look) |
| `04` | **The Muse — Endless Saree** | Continuous 3D Catmull-Rom undulating S-curve saree ribbon stitching `10` nocturnal editorial campaign panels alongside a woven Zari border strip and pointer-drag inertia. | [`#endless`](https://aruvi-inky.vercel.app/#endless) |
| `05` | **Find Your Forever Saree** | Complete `42`-weave collection presented in an interactive fanned wheel arc and switchable list grid with faceted category/colour/INR price filters, live search, sort, and rotating zari mandala cards. | [`#catalogue`](https://aruvi-inky.vercel.app/#catalogue) |
| `06` | **Every Silk, On the Rail** | Slanted brass boutique rack carrying `29` pieces (`13` silk sarees displayed simultaneously across desktop viewports via synchronous CSS `cqw` sizing) with 8-node Verlet spring pendulum physics and garment inspection modals. | [`#rail`](https://aruvi-inky.vercel.app/#rail) |
| `07` | **Silk in Motion** | `9:16` editorial fashion film carousel (`5` motion stories) with hover/focus stream activation, keyboard-accessible story modal playback, and WebVTT caption endpoints. | [`#films`](https://aruvi-inky.vercel.app/#films) |
| `08` | **The Bridal Collection** | Interactive pre-dawn sandstone corridor lit by pointer-carried diya glow across `7` antique brass *kutthuvilakku* lamps, marigold garland arch framing, floating organic petals, and non-occluding bridal cross-dissolves. | [`#bridal`](https://aruvi-inky.vercel.app/#bridal) |
| `09` | **Three Silks, One Weave** | Interactive 3D teak & rosewood loom (`4` batched `InstancedMesh` warp passes across `105` strands) weaving visitor-selected **Border**, **Body**, and **Pallu** silks into a live `1024px` cloth texture and discounted 3-silk bundle. | [`#loom`](https://aruvi-inky.vercel.app/#loom) |
| `10` | **Maroon Ribbon & Atelier Footer** | Desktop `16`-node spring-wave silk ticker with global motion pause (`❚❚` / `▶`), atelier newsletter subscription with verified unsubscribe tokens, and concierge links. | [`#footer`](https://aruvi-inky.vercel.app/#footer) |

---

## Visual System & Palette

| Token | Hex | Surface Role |
|:---|:---|:---|
| `--ink` | `#15110D` | Primary display ink & editorial body typography (`@fontsource-variable/inter`) |
| `--warm-black` | `#1C1512` | High-contrast cards and charcoal surfaces |
| `--muted` | `#6F685F` | Eyebrow hairlines, secondary prices, and metadata |
| `--gold` | `#B8862F` | Metallic zari accents, card trim, and stitched highlights |
| `--gold-light` | `#E2B65C` | Gradient word highlights, ring highlights, and focus rings |
| `--kumkum` | `#8E1B2C` | Primary CTA pills (`pill-btn--kumkum`) and active wishlist state |
| `--kumkum-deep` | `#5D1320` | Pressed hover depth and stitched crest borders |
| `--paper` | `#FFFFFF` | Studio white editorial gallery floors |
| `--paper-warm` | `#FAF8F4` | Loom & product surface warmth |
| `--theatre` | `#170C0A` | Dark theatrical WebGL backdrops (`#endless`, `#bridal`) |
| `--ribbon` | `#2B0C15` | Fixed bottom silk ticker ribbon and atelier footer |

---

## System Architecture

```mermaid
flowchart TB
  subgraph Client["App Router + Interactive Client Layer"]
    UI["10 Editorial Sections<br/>(Hero -> Moods -> Look -> Endless -> Catalogue -> Rail -> Films -> Bridal -> Loom -> Footer)"]
    Stage["Unified StageCoordinator<br/>Single Shared WebGL Canvas + DOM Ticker + QualityGovernor"]
    Store["Zustand Persistent Store<br/>Zod Schema Envelope + Bundle Repricing + Undo Stack"]
    UI --> Stage
    UI --> Store
  end

  subgraph Catalog["Content & Verified Asset Governance"]
    Manifest["Type-Safe Schemas & Asset Manifests<br/>(42 Sarees · 29 Rail · 8 Looks · 7 Bridal · 6 Moods · 10 Endless)"]
    Media["AVIF-First Picture Delivery<br/>(/public/media/* WebP + AVIF pairs + ?v= cache tokens)"]
    UI --> Manifest --> Media
  end

  subgraph Server["Next.js Route Handlers & Commerce Engine"]
    Quote["Integer-Paise Quote & Pricing Engine<br/>(10% Grouped Bundle Verification · Server Totals)"]
    DB["SQLite Persistence Layer (node:sqlite)<br/>WAL + Additive Migrations 001/002 · Vercel /tmp Fallback"]
    Admin["Fail-Closed Admin & Security Gates<br/>(HMAC Webhooks · Session Auth · Serviceability PINs)"]
    Store --> Quote --> DB
    Admin --> DB
  end
```

### Repository Organization

```text
aruvi/
├── app/                  # App Router pages (/, /catalogue, /sarees/[slug], /pieces/[slug], /checkout, /orders, /admin) & API routes
├── components/           # Shared atelier shell, FloatingMenu, JellyRibbon, MediaSlot (<picture> AVIF), SharedStageCanvas, drawers
├── config/               # Centralized merchant-gated BrandConfig, palette, nav links & section copy (config/brand.ts)
├── content/              # Verified product data, Zod schemas, studio asset manifests & shot governance
├── engine/               # Unified StageCoordinator, GLSL silk shaders (silkShader.ts), Verlet springs, off-thread decode, QualityGovernor
├── hooks/                # Shared transient UI interaction hooks
├── lib/                  # Integer-paise pricing, quoteEngine, SQLite client & additive migrations, ordersStore, adminAuth, serviceability
├── sections/             # Isolated section orchestrators across all 10 editorial chapters
├── store/                # Validated Zustand + localStorage bag, wishlist, filter & origin restoration store
├── public/media/         # Curated WebP + AVIF photography, textures & 9:16 H.264/MP4 clips
├── scripts/              # Asset validators, release hygiene scan, bundle analyzer & SQLite dev seed
├── tests/                # Vitest unit/SQLite/API suite (29 tests) & Playwright multi-viewport E2E QA
└── docs/                 # Architecture specs, security review, deployment runbook & measured performance reports
```

---

## Key Engineering Highlights

- **Single-Canvas WebGL Orchestration:** [StageCoordinator](engine/stage.ts) drives a single fixed WebGL context using viewport scissor clipping and throttled `IntersectionObserver` bounds, paired with adaptive DPR scaling (`QualityGovernor`), hardware `InstancedMesh` batching (`105` loom warps rendered in `4` draw calls), and complete geometry/material/texture cleanup on exit.
- **Zero-React-Re-Render Motion:** [JellyRibbon](components/JellyRibbon.tsx) and [FloatingMenu](components/FloatingMenu.tsx) drive 60 Hz SVG spring ripples and scroll progress (`scaleX`) directly on DOM/compositor properties without triggering React tree reconciliation on scroll or rAF frames.
- **AVIF Content Negotiation & Preload Gating:** [MediaSlot](components/MediaSlot.tsx) pairs deterministic `.webp` fallback `src` attributes with `<source type="image/avif">` across `170` image assets (`~30%` raw byte reduction), while deferring below-the-fold preloads (`FullLook`, `Bridal`, `Catalogue`, `Endless`) until scroll proximity.
- **Authoritative Server Commerce:** Checkout quotes, grouped `10%` look/loom discounts, PIN code serviceability, atomic inventory reservations, returns/cancellations, HMAC payment/webhook verification, and fail-closed admin consoles execute server-side in integer paise (`₹`) via `node:sqlite`.

---

## Measured Production Performance

All benchmarks were measured against the running production Next.js `16.5.3` server using Playwright Chromium CDP (`desktop 1920×1080`, `laptop 1366×768`, and `4x` CPU-throttled `mobile 390×844`):

| Metric | Desktop `1920×1080` | Laptop `1366×768` | Mobile `390×844` (`4x` CPU) |
|:---|---:|---:|---:|
| **Initial Transfer (`scrollY = 0`)** | `14,674.4 KB` → **`3,780.9 KB`** (`-74.2%`) | `14,897.8 KB` → **`4,431.1 KB`** (`-70.3%`) | `14,923.5 KB` → **`3,439.1 KB`** (`-77.0%`) |
| **Initial Image Payload** | `14,195.3 KB` → **`3,297.9 KB`** (`-76.8%`) | `14,195.3 KB` → **`3,731.7 KB`** (`-73.7%`) | `14,233.4 KB` → **`2,957.1 KB`** (`-79.2%`) |
| **Full-Scroll Image Payload** | `15,874.5 KB` → **`9,337.1 KB`** (`-41.2%`) | `15,874.5 KB` → **`9,833.4 KB`** (`-38.1%`) | `15,482.7 KB` → **`9,060.0 KB`** (`-41.5%`) |
| **Total Blocking Time (Initial)** | `3,110 ms` → `3,073 ms` | `1,925 ms` → **`1,695 ms`** (`-11.9%`) | `3,223 ms` → **`1,612 ms`** (`-50.0%`) |
| **Cumulative Layout Shift (CLS)** | `0` → **`0`** | `0.0102` → **`0.0102`** | `0.0381` → **`0.0041`** (`-89.2%`) |
| **Load Complete (`loadEventEnd`)** | `498 ms` → **`240 ms`** (`-51.8%`) | `412 ms` → **`289 ms`** (`-29.9%`) | `1,113 ms` → `1,155 ms` |
| **Console & Page Errors** | `0` | `0` | `0` |

Full benchmark methodology, per-section asset breakdowns, and trace counters are documented in [aruvi-performance-baseline.md](docs/aruvi-performance-baseline.md) and [aruvi-final-performance-report.md](docs/aruvi-final-performance-report.md).

---

## Local Setup & Verification

> Requires **Node.js `22.x`** (`>= 22.12` for built-in `node:sqlite`) and **npm**.

```powershell
# 1. Install dependencies
npm ci

# 2. Configure environment variables (safe showcase defaults apply when unset)
copy .env.example .env.local

# 3. Start local development server (http://localhost:3000)
npm run dev

# 4. Run full verification & build pipeline
npm run typecheck      # Strict TypeScript compilation
npm run lint           # ESLint checks
npm run test           # Vitest unit, SQLite & API tests (29/29)
npm run check:assets   # Validate 78 primary WebP + AVIF studio pairs
npm run check:release  # Release hygiene & asset governance gate
npm run build          # Production Next.js Turbopack build (93 routes)
node scripts/check-bundle.mjs
```

Run the Playwright storefront suite against a running server:

```powershell
npx playwright test tests/e2e/atelier.spec.ts --project=chromium
```

---

## Documentation Index

| Domain | Reference Documents |
|:---|:---|
| **Architecture & Rendering** | [ARCHITECTURE.md](docs/ARCHITECTURE.md) · [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · [SILK_SHADER.md](docs/SILK_SHADER.md) · [CLOTH_SIMULATION.md](docs/CLOTH_SIMULATION.md) · [ANIMATION_ARCHITECTURE.md](docs/ANIMATION_ARCHITECTURE.md) · [DECISIONS.md](DECISIONS.md) |
| **Data & Commerce** | [CONTENT_MODEL.md](docs/CONTENT_MODEL.md) · [COMMERCE_ARCHITECTURE.md](docs/COMMERCE_ARCHITECTURE.md) |
| **Security, QA & Deployment** | [SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) · [ACCESSIBILITY_REPORT.md](docs/ACCESSIBILITY_REPORT.md) · [TESTING_REPORT.md](docs/TESTING_REPORT.md) · [DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| **Performance Engineering** | [PERFORMANCE_REPORT.md](docs/PERFORMANCE_REPORT.md) · [aruvi-performance-baseline.md](docs/aruvi-performance-baseline.md) · [aruvi-final-performance-report.md](docs/aruvi-final-performance-report.md) |

---

## Disclosure

By default, ARUVI boots in curated showcase mode (`Concept showcase · Illustrative pricing`), keeping live payments and `/admin` fail-closed (`HTTP 503`) unless merchant credentials are supplied via environment variables per [DEPLOYMENT.md](docs/DEPLOYMENT.md) and [CREDITS.md](CREDITS.md).

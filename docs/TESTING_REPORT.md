# Testing Report — ARUVI Production & Sandbox Acceptance Verification

All checks reported below ran cleanly against the current source on `Next.js 16.5.3` (Turbopack), React `19`, Node.js `v22.18.0`, SQLite (`node:sqlite`), Vitest `3.1`, and Playwright. Full control-by-control classification lives in [`RELEASE_TESTS.csv`](../RELEASE_TESTS.csv).

## 1. Automated Commands & Observed Results

| Verification | Command | Result | Key Proven Coverage |
|---|---|---|---|
| **TypeScript Strict** | `npm run typecheck` | **Passed (`exit 0`)** | Zero errors across all routes, DB repositories, shaders, and React components |
| **ESLint** | `npm run lint` | **Passed (`exit 0`)** | Zero errors or React Hook compiler warnings |
| **Vitest Unit & SQLite Integration** | `npm run test` | **Passed (`3/3` files, `29/29` tests, `3.14s`)** | Integer-paise math & grouping, `001` & `002` migration parity, `seedDevCatalogFixtures` prod guard, fail-closed `NODE_ENV=production` block on `test-adapter`, concurrent last-unit contention (`409 Conflict`) + abandoned reservation expiration, unserviceable PIN rejection (`422`), express shipping quote, full customer pay -> lookup -> merchant pack/ship/deliver -> return/refund & single atomic restock, `/api/enquiries`, newsletter unsubscribe |
| **Production Build & Release Hygiene** | `npm run build && npm run check:release && node scripts/check-bundle.mjs` | **Passed (`exit 0`)** | Compiled `68` static/SSG routes + all dynamic admin/order/payment APIs; `check:release` scanned `555` public media files with zero leaked screenshots, sample PII, or secret variable identifiers in browser chunks; initial HTML JS total `275.2 KB gzip` |
| **Playwright E2E (Production `next start`, Unconfigured Mode)** | `npx playwright test --reporter=list` | **Passed (`4` passed, `4` platform-gated skips, `3.1m`)** | Chromium 10-section interaction (0 console/page/CSP errors), `/contact` persisted `ENQ-`, `/orders` `403` lookup rejection, `/checkout` & `/admin` fail-closed notices, 10 viewports + `200%` zoom + `24` desktop/mobile reference captures, `?nowebgl=1` reduced-motion metrics (`medianMs: 180.5`, `p95Ms: 388.8`), and WebKit fallback journey |
| **Sandbox Customer + Merchant UI Acceptance** | `node tests/e2e/sandbox-acceptance.mjs` (non-production isolated server + seeded SQLite) | **Passed (`exit 0`, `37s`)** | Real Chromium flow: `/sarees/magenta-shot-silk` weave loupe -> Fitted Blouse Size 36 -> PIN `600004` service zone -> INR checkout payment (`₹29,800`) -> durable `/orders/[id]` -> `/admin` Pack / Ship (`BD-ARUVI-901`) / Deliver -> Customer RMA (`ARV-RMA-0001`) -> Admin Refund & Restock -> verified SQLite `stock_qty = 2` |

## 2. Explicit Boundaries & Blocked Items

- **Live Razorpay Settlement (`BLOCKED`)**, **Real Merchant Studio Photography (`BLOCKED`)**, and **Live Newsletter ESP (`BLOCKED`)** remain clearly gated pending external merchant credentials and visual deliverables (`docs/EXTERNAL_DEPENDENCIES.md`, `ASSETS_MISSING.md`).
- **Physical iOS/Android Hardware & Firefox (`UNRUN`)**: Windows Chromium uses ANGLE SwiftShader WebGL emulation, Windows Playwright WebKit runs `?nowebgl=1` fallback, and Playwright Firefox binary is absent in this environment.

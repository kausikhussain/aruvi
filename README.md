# ARUVI — Digital Silk Atelier

Design-locked Next.js App Router storefront and spatial textile experience for **ARUVI**, pairing real-time GLSL warp/weft silk shaders and cloth simulations with relational SQLite persistence, fail-closed admin operations, and integer-paise server commerce validation.

## Quick Verification

```powershell
npm run typecheck      # Strict TypeScript check
npm run lint           # ESLint across app, sections, engine, lib, tests
npm run test           # Vitest unit + SQLite + API integration suite (29 tests)
npm run check:assets   # Verify primary studio WebP + AVIF media pairs
npm run check:release  # Release hygiene & asset governance gate
npm run build          # Production Next.js Turbopack build
npm run test:e2e       # Playwright Chromium + WebKit E2E suite
```

## Documentation Index

- **Architecture & Shaders**: [ARCHITECTURE.md](docs/ARCHITECTURE.md), [ANIMATION_ARCHITECTURE.md](docs/ANIMATION_ARCHITECTURE.md), [COMMERCE_ARCHITECTURE.md](docs/COMMERCE_ARCHITECTURE.md), [CONTENT_MODEL.md](docs/CONTENT_MODEL.md), [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), [SILK_SHADER.md](docs/SILK_SHADER.md), [CLOTH_SIMULATION.md](docs/CLOTH_SIMULATION.md), [DECISIONS.md](DECISIONS.md)
- **Quality, Security & Release**: [SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md), [ACCESSIBILITY_REPORT.md](docs/ACCESSIBILITY_REPORT.md), [TESTING_REPORT.md](docs/TESTING_REPORT.md), [DEPLOYMENT.md](docs/DEPLOYMENT.md)
- **Performance Engineering**: [PERFORMANCE_REPORT.md](docs/PERFORMANCE_REPORT.md), [aruvi-performance-baseline.md](docs/aruvi-performance-baseline.md), [aruvi-final-performance-report.md](docs/aruvi-final-performance-report.md)

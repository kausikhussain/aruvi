# Typed Content Architecture & Brand Truth — ARUVI

## Central Brand Config (`config/brand.ts` & `content/merchant.ts`)
Exports `brand` (and `BRAND` alias) typed cleanly for centralized editing:
- `name`: `"ARUVI"`, `shortName`: `"ARUVI"`
- `tagline`: `"Silk woven for the divine."`
- `isDemo`: `!MERCHANT_CONFIG.isLiveMerchant` (`true` unless `NEXT_PUBLIC_LIVE_MERCHANT=1`)
- `establishmentYear`: `1952` (concept atelier reference framing preserved under design lock; footer clearly marks `Demo brand`)
- `verifiedOrigin`: `MERCHANT_CONFIG.verifiedOrigin` (`null` until live merchant config is supplied)
- `commerce.bundleDiscountPercent`: `10`

## Zod-Validated Collections (`content/schemas.ts`)
Every dataset is strictly parsed in Vitest (`tests/unit/pricing-and-catalogue.test.ts`), carrying explicit `publicationStatus` (`"published" | "unpublished"`) and `assetRightsStatus` metadata where required:
- **Hero (`content/hero.ts`)**: `8` hero silks (`HeroSilkSchema`) mapped directly to canonical `CATALOGUE_SAREES`.
- **Six Moods (`content/moods.ts`)**: `6` room themes (`MoodRoomSchema`).
- **Full Look (`content/fullLook.ts`)**: `8` styled ensembles (`FullLookSchema`), each containing `6` components (`saree`, `blouse`, `choker`, `earrings`, `bangles`, `belt`) with normalized body zoom anchors (`x`, `y`, `zoom`).
- **Endless Saree (`content/endless.ts`)**: `10` silk panels (`EndlessPanelSchema`).
- **Catalogue (`content/catalogue.ts`)**: `42` saree records (`CatalogueSareeSchema`) across `6` categories (`Kanjivaram`, `Banarasi & Paithani`, `Bridal`, `Soft Silk`, `Georgette`, `Cotton`), `7` color groups, and configurable INR price ranges.
- **The Rail (`content/rail.ts`)**: `25` garments (`RailPieceSchema`); pure silk sarees (`rail-01` .. `rail-09`) explicitly set `hasSizes: false`; tailored half-sarees and blouses (`rail-10` .. `rail-25`) set `hasSizes: true` and `sizes: ["34", "36", "38", "40", "42"]`.
- **Films (`content/films.ts`)**: `5` 9:16 concept reels (`FilmReelSchema`) served with same-origin WebVTT captions at `/api/films/[id]/captions`.
- **Bridal Corridor (`content/bridal.ts`)**: `7` bridal looks (`BridalLookSchema`) paired with interactive lamps `0..6`.
- **The Loom (`content/loom.ts`)**: `9` custom silks (`LoomSilkSchema`) selectable into Border, Body, and Pallu slots.

## SEO Restraint
- All `42` `/sarees/[slug]` pages generate static params (`app/sarees/[slug]/page.tsx`).
- While `BRAND.isDemo === true`, Schema.org `Product` / `Offer` JSON-LD is intentionally suppressed (`null`) and `robots` defaults to `noindex, nofollow`.

# Architecture Overview — ARUVI Digital Silk Atelier

## 1. Layered Separation of Concerns

```text
app/                Next.js App Router pages, SSG product routes, Fail-closed /admin & /api/* handlers
config/             Central brand metadata (config/brand.ts), commerce mode & merchant configuration
content/            Zod-validated domain fixtures, asset manifest, publication/rights metadata
sections/           The 10 design-locked storefront scenes + pure loom row-memory engine (loomEngine.ts)
engine/             Unified StageCoordinator (1 shared WebGL canvas + DOM tickers), shaders, quality governor, Verlet springs
store/              Zustand persisted bag & wishlist state with grouped bundle repricing & corrupt-storage recovery
lib/db/             Node built-in node:sqlite DatabaseSync client, transactional migrations (001_initial.sql), guarded dev seed
lib/server/         Server-side pricing validation, SQLite order repository, HMAC-SHA256 admin auth & Razorpay webhooks
components/         Global navigation, fixed spring ribbon, drawers, checkout UI, admin console UI
```

## 2. Rendering & Animation Ownership (`engine/stage.ts`)

- **One WebGL Canvas**: `StageCoordinator` owns a single `<canvas data-testid="shared-webgl-canvas">` shared via scissor + viewport clipping across registered WebGL scenes (`hero`, `bridal`, `loom`), ensuring `canvasCount === 1` and graceful disposal on offscreen exit beyond `4.5 * vh`.
- **Unified DOM Tickers**: Non-WebGL kinetic sections (`moods`, `catalogue`, `rail`, `ribbon`) subscribe through `stageCoordinator.registerDomTicker()`, sharing one global `requestAnimationFrame` clock, visibility pause, `global-motion-pause` toggle, and `prefers-reduced-motion` suspension.
- **Loom Row-Memory Engine**: `sections/loom/loomEngine.ts` maintains immutable row assignments (`border`, `body`, `pallu`) across `120` woven warp rows independently of Three.js and React JSX.

## 3. Server Commerce & Relational Storage (`lib/db/` & `lib/server/`)

- All monetary math uses integer paise in [lib/pricing.ts](file:///e:/Saree/aruvi-saree/lib/pricing.ts).
- `/api/quote` and `/api/checkout` recompute line totals and `10%` complete-look / 3-silk Loom bundle discounts purely on the server, returning `409 Conflict` on stale client quotes and `503` when commerce credentials are absent.
- `lib/db/migrations/001_initial.sql` provisions `schema_migrations`, `categories`, `products`, `product_images`, `product_variants`, `orders`, `order_items`, `payment_events`, `enquiries`, `newsletter_subscriptions`, and `admin_audit_logs`.
- Webhook processing (`app/api/webhooks/razorpay/route.ts`) verifies HMAC-SHA256 signatures, enforces idempotent `event_id` deduplication, and decrements `product_variants.stock_qty` inside an atomic SQLite `BEGIN IMMEDIATE` transaction once per paid order.

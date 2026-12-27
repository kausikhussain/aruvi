# Deployment & Release Procedure — ARUVI Storefront

## 1. Environment Variables (`.env.example`)

- **Default Safe Mode**: Leaving payment, admin, and ESP keys unset keeps `/checkout` payment creation disabled (`HTTP 503`), keeps `/admin` fail-closed (`HTTP 503`), omits unverified heritage/founding claims, and prevents demo seeding without explicit non-production flags.
- **Admin Operations**: Supply strong random `ADMIN_PASSCODE` and `ADMIN_SESSION_SECRET` (`>= 32` bytes).
- **Live Commerce (`razorpay` / `enquiry`)**:
  - Razorpay: `COMMERCE_MODE=razorpay`, `RAZORPAY_KEY_ID`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. Note: `test-adapter` is structurally blocked whenever `NODE_ENV=production`.
  - Enquiries: `COMMERCE_MODE=enquiry`, `NEXT_PUBLIC_WHATSAPP_NUMBER`.
- **Merchant Verification & Delivery**: `NEXT_PUBLIC_LIVE_MERCHANT=1`, `NEXT_PUBLIC_MERCHANT_NAME`, `NEXT_PUBLIC_MERCHANT_ORIGIN`, `NEXT_PUBLIC_VERIFIED_FOUNDING_YEAR`, `NEXT_PUBLIC_VERIFIED_ZARI=1`, `NEXT_PUBLIC_DELIVERY_CONFIGURED=1`, `NEXT_PUBLIC_PHYSICAL_STORE=1`, `NEXT_PUBLIC_STORE_ADDRESS`, `NEWSLETTER_PROVIDER_URL`.
- **Database Path (`ARUVI_DB_PATH`)**: Set to a persistent writable volume path in single-node deployments (default `.tmp/db/aruvi.sqlite`). Run `node scripts/db-seed.mjs` (in staging/dev) or initialize migrations on boot via `getDb()`.

## 2. Release & Rollback Verification Checklist

```powershell
npm run typecheck
npm run lint
npm run test
npm run build
npm run check:release
node scripts/check-bundle.mjs
npx playwright test --reporter=list
```

- **Rollback Procedure**: Restore prior Git release tag + re-run `npm ci && npm run build`; SQLite migrations (`lib/db/migrations/001` & `002`) are strictly additive (`ALTER TABLE ADD COLUMN` / `CREATE TABLE IF NOT EXISTS`) so prior SQLite snapshots remain readable without destructive drops. Back up `.sqlite`, `-wal`, and `-shm` together cleanly before deploying schema updates and test restoration into an isolated `ARUVI_DB_PATH`.

# Security Review — ARUVI Storefront & Admin API

## 1. HTTP Security Headers & CSP (`next.config.ts`)

Verified against live production `next start` responses in Playwright (`console.error` fail-on-CSP-violation):

- `Content-Security-Policy`:
  - `default-src 'self'`
  - `script-src 'self' 'unsafe-inline'` in production (`'unsafe-eval'` stripped in `NODE_ENV=production`)
  - `style-src 'self' 'unsafe-inline'`
  - `img-src 'self' data: blob:`
  - `media-src 'self' blob:` — Note: a prior inline `data:text/vtt` caption URL triggered a browser CSP block during E2E testing and was replaced with same-origin Route Handler `/api/films/[id]/captions` serving validated `text/vtt; charset=utf-8` with `X-Content-Type-Options: nosniff`.
  - `frame-ancestors 'none'`
  - `object-src 'none'`
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

## 2. Authentication, Secrets & Fail-Closed Gates

| Surface | Control Implemented | Verified Behavior When Unconfigured |
|---|---|---|
| **Admin Session Signing (`lib/server/adminAuth.ts`)** | `ADMIN_PASSCODE` compared using SHA-256 + `crypto.timingSafeEqual`; cookie (`aruvi_admin_session`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in HTTPS/prod) signed with HMAC-SHA256 using `ADMIN_SESSION_SECRET` | Returns `null` / denies access (`401` or `503` if `ADMIN_PASSCODE` or `ADMIN_SESSION_SECRET` missing); `/admin` shows `[data-testid="admin-unconfigured-notice"]` without rendering catalog mutators |
| **Checkout Creation (`app/api/checkout/route.ts`)** | `getServerCommerceMode()` fails closed to `"unconfigured"`; Zod validates customer input; `/api/quote` price integrity cross-checked with `409` on mismatch; idempotency keys enforced per order | Returns HTTP `503` (`Commerce integration not configured`); UI disables `[data-testid="checkout-create-order-btn"]` |
| **Test Adapter Guard (`app/api/checkout/test-webhook/route.ts`)** | Requires both `COMMERCE_MODE=test-adapter` and `ENABLE_TEST_PAYMENT_ADAPTER=1`, plus `NODE_ENV !== "production"` and HMAC-SHA256 adapter signature verification (`verifyTestAdapterPaymentSignature`) | Returns HTTP `404` when test adapter flags are inactive |
| **Razorpay Webhooks (`app/api/webhooks/razorpay/route.ts`)** | Raw request body verified against `X-Razorpay-Signature` via `crypto.timingSafeEqual` and `RAZORPAY_WEBHOOK_SECRET`; rejects unsigned or tampered requests (`400`/`401`); deduplicates by `payment_events.event_id` | Rejects webhook calls fail-closed when secret is missing or invalid |
| **Order Lookup (`app/api/orders/[id]/route.ts`)** | Requires per-order cryptographically random access token verified via SHA-256 hash comparison using `crypto.timingSafeEqual` | Returns HTTP `403` without revealing PII or line items |
| **Dev Fixture Seeding (`lib/db/seedDev.ts`)** | Refuses execution when `NODE_ENV === "production"` unless `ALLOW_DEMO_SEED=1` is set intentionally | Throws error before opening transaction |

## 3. Input Validation & Data Integrity

- **Server Actions & Route Handlers**: Validated with strict Zod schemas (`CheckoutCustomerSchema`, email RFC validation + honeypot `website` trap in [app/actions/newsletter.ts](file:///e:/Saree/aruvi-saree/app/actions/newsletter.ts)).
- **SQL Injection Prevention**: Every SQLite query across `lib/server/ordersStore.ts`, `lib/db/seedDev.ts`, `app/api/admin/products/route.ts`, and `app/api/admin/orders/route.ts` uses bound positional parameters (`?`) via `db.prepare(...)`, never string concatenation.
- **Admin Traceability**: Catalog publication, asset rights status, and variant inventory edits log `{ actor, action, target_type, target_id, payload_json, created_at }` to `admin_audit_logs`.
- **Client Persistence Defense**: `store/atelierStore.ts` validates rehydrated `localStorage` JSON shape, ignores corrupt strings (`atelier.spec.ts` corrupt storage test), and recomputes prices on the server prior to order creation.

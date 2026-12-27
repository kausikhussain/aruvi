# Commerce Architecture — ARUVI Storefront & Operations

## 1. Zero-Dummy Commerce & Environment Isolation

- **`COMMERCE_MODE` (`content/merchant.ts`)**: Fails closed to `"unconfigured"` whenever Razorpay or WhatsApp credentials are unset. Even if `COMMERCE_MODE=test-adapter` and `ENABLE_TEST_PAYMENT_ADAPTER=1` are injected while running under `NODE_ENV=production` (`next start`), `getServerCommerceMode()` strictly rejects the test adapter (`HTTP 503` verified in unit test and sandbox test).
- **Authoritative Server Quote (`POST /api/quote` & `lib/server/quoteEngine.ts`)**:
  - Calculates integer paise unit prices, 10% complete-look / 3-silk Loom group discounts (`repriceGroupedBundles`), Indian GST breakup (`5%`), PIN serviceability (`lib/server/serviceability.ts` + `/api/serviceability`), and shipping tier (`standard` vs `express`).
  - Rejects stale client totals or concurrent inventory conflicts with HTTP `409 Conflict` and unserviceable PIN codes with HTTP `422 Unprocessable`.

## 2. Relational SQLite Schema & Migrations (`001` & `002`)

Executed via `node:sqlite` (`DatabaseSync` in WAL mode with foreign keys enabled) and bootstrapped via `scripts/db-seed.mjs`:

- **`001_initial.sql`**: `schema_migrations`, `categories`, `products`, `product_images`, `product_variants`, `orders`, `order_items`, `payment_events`, `enquiries`, `newsletter_subscriptions`, `admin_audit_logs`.
- **`002_fulfilment_reservations_returns.sql`**:
  - Extends `orders` with `fulfilment_status`, `carrier_name`, `tracking_number`, `shipping_method`, `tax_paise`, `shipped_at`, `delivered_at`, `cancelled_at`.
  - Extends `newsletter_subscriptions` with `unsubscribed`, `unsubscribed_at`.
  - Creates `stock_reservations` (indexed on `product_id, variant_size, released_at, expires_at`).
  - Creates `return_requests` (RMA tracking, requested/approved refund paise, resolution type, restocked flag).
  - Creates `service_zones` (Indian PIN prefix serviceability, standard/express fee paise, ETA labels).

## 3. Atomic Reservations, Fulfilment & Returns (`lib/server/ordersStore.ts`)

1. **Last-Unit Contention & Expiration**: Inside `BEGIN IMMEDIATE`, `createOrderRecord` expires abandoned reservations (`expires_at <= now`), validates `product_variants.stock_qty - active_reserved >= qty`, and reserves inventory for 15 minutes (`InsufficientStockError` -> `HTTP 409` on concurrent buyers).
2. **Idempotent Settlement & Late Webhooks**: `transitionOrderState` deduplicates by `payment_events.event_id`, releases reservations cleanly on `paid`/`failed`/`cancelled`, and guards against negative inventory if a late webhook captures after reservation expiry.
3. **Customer Order Tracking, Cancel & Return (`/orders`, `/orders/[id]`)**:
   - Protected `/api/orders/lookup` validates `orderNumber` + `email` before issuing scoped tracking access.
   - `/api/orders/[id]/cancel` releases reservations or restocks decremented items pre-dispatch.
   - `/api/orders/[id]/return` accepts `return_refund` / `exchange` requests exclusively on `paid` + `delivered` orders within purchased quantities.
4. **Merchant Back Office (`/admin`, `/api/admin/orders/[id]`, `/api/admin/returns`)**:
   - Pack, ship (with carrier & tracking #), deliver, approve/reject/refund returns up to net item total, and atomically restock once (`WHERE restocked = 0`) with full `admin_audit_logs` records.
5. **Contact Enquiries & Newsletter (`/contact`, `/api/enquiries`, `/api/newsletter/unsubscribe`)**:
   - Enquiries persist cleanly to SQLite `enquiries` for merchant follow-up; newsletter subscriptions handle duplicates and unsubscribe cleanly while refusing local fake storage if `NEWSLETTER_PROVIDER_URL` is absent.

ALTER TABLE orders ADD COLUMN fulfilment_status TEXT NOT NULL DEFAULT 'unfulfilled';
ALTER TABLE orders ADD COLUMN carrier_name TEXT;
ALTER TABLE orders ADD COLUMN tracking_number TEXT;
ALTER TABLE orders ADD COLUMN shipping_method TEXT NOT NULL DEFAULT 'standard';
ALTER TABLE orders ADD COLUMN tax_paise INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN shipped_at TEXT;
ALTER TABLE orders ADD COLUMN delivered_at TEXT;
ALTER TABLE orders ADD COLUMN cancelled_at TEXT;

ALTER TABLE newsletter_subscriptions ADD COLUMN unsubscribed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE newsletter_subscriptions ADD COLUMN unsubscribed_at TEXT;

CREATE TABLE IF NOT EXISTS stock_reservations (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  variant_size TEXT NOT NULL DEFAULT 'one-size',
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  expires_at TEXT NOT NULL,
  released_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reservations_active
  ON stock_reservations(product_id, variant_size, released_at, expires_at);

CREATE TABLE IF NOT EXISTS return_requests (
  id TEXT PRIMARY KEY,
  rma_number TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  resolution_type TEXT NOT NULL CHECK(resolution_type IN ('return_refund', 'exchange')),
  reason TEXT NOT NULL,
  items_json TEXT NOT NULL,
  requested_refund_paise INTEGER NOT NULL CHECK(requested_refund_paise >= 0),
  approved_refund_paise INTEGER NOT NULL DEFAULT 0 CHECK(approved_refund_paise >= 0),
  status TEXT NOT NULL CHECK(status IN ('requested', 'approved', 'rejected', 'refunded')),
  merchant_note TEXT NOT NULL DEFAULT '',
  restocked INTEGER NOT NULL DEFAULT 0 CHECK(restocked IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_returns_order ON return_requests(order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS service_zones (
  pin_prefix TEXT PRIMARY KEY,
  region_name TEXT NOT NULL,
  serviceable INTEGER NOT NULL DEFAULT 1 CHECK(serviceable IN (0, 1)),
  standard_fee_paise INTEGER NOT NULL DEFAULT 0 CHECK(standard_fee_paise >= 0),
  express_fee_paise INTEGER NOT NULL DEFAULT 25000 CHECK(express_fee_paise >= 0),
  eta_label TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

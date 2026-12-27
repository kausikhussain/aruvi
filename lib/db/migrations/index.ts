export interface MigrationDefinition {
  readonly version: number;
  readonly name: string;
  readonly sql: string;
}

export const INITIAL_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  weave_label TEXT NOT NULL,
  description TEXT NOT NULL,
  color TEXT NOT NULL,
  price_paise INTEGER NOT NULL CHECK(price_paise >= 0),
  asset_rights_status TEXT NOT NULL,
  publication_status TEXT NOT NULL CHECK(publication_status IN ('published', 'unpublished')),
  is_demo_fixture INTEGER NOT NULL DEFAULT 1 CHECK(is_demo_fixture IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_products_publication ON products(publication_status, category_id);

CREATE TABLE IF NOT EXISTS product_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  alt_text TEXT NOT NULL,
  view_type TEXT NOT NULL DEFAULT 'front',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE,
  size_label TEXT NOT NULL DEFAULT 'one-size',
  stock_qty INTEGER NOT NULL DEFAULT 0 CHECK(stock_qty >= 0)
);

CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  access_token_hash TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_order_id TEXT NOT NULL UNIQUE,
  payment_id TEXT,
  status TEXT NOT NULL CHECK(status IN ('pending', 'paid', 'failed', 'cancelled')),
  stock_decremented INTEGER NOT NULL DEFAULT 0 CHECK(stock_decremented IN (0, 1)),
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address_json TEXT NOT NULL,
  quote_json TEXT NOT NULL,
  subtotal_paise INTEGER NOT NULL CHECK(subtotal_paise >= 0),
  discount_paise INTEGER NOT NULL CHECK(discount_paise >= 0),
  shipping_paise INTEGER NOT NULL CHECK(shipping_paise >= 0),
  grand_total_paise INTEGER NOT NULL CHECK(grand_total_paise >= 0),
  confirmation_email_status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, created_at);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  variant_size TEXT,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  unit_price_paise INTEGER NOT NULL CHECK(unit_price_paise >= 0),
  discount_paise INTEGER NOT NULL CHECK(discount_paise >= 0),
  line_total_paise INTEGER NOT NULL CHECK(line_total_paise >= 0),
  bundle_group_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS payment_events (
  event_id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending', 'paid', 'failed', 'cancelled')),
  note TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_payment_events_order ON payment_events(order_id, created_at);

CREATE TABLE IF NOT EXISTS enquiries (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL DEFAULT '',
  contact_channel TEXT NOT NULL,
  message TEXT NOT NULL,
  items_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'responded', 'closed')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS newsletter_subscriptions (
  email TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK(status IN ('recorded_local', 'sent_to_provider')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_logs(created_at DESC);
`.trim();

export const FULFILMENT_RESERVATIONS_SQL = `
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
`.trim();

export const DB_MIGRATIONS: readonly MigrationDefinition[] = [
  {
    version: 1,
    name: "001_initial",
    sql: INITIAL_SCHEMA_SQL,
  },
  {
    version: 2,
    name: "002_fulfilment_reservations_returns",
    sql: FULFILMENT_RESERVATIONS_SQL,
  },
];

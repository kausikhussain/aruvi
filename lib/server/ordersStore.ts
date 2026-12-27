import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { getDb, runInTransaction } from "@/lib/db/client";
import type { AuthoritativeQuote } from "./quoteEngine";
import type { ShippingMethod } from "./serviceability";

export type OrderStatus = "pending" | "paid" | "failed" | "cancelled";
export type FulfilmentStatus = "unfulfilled" | "packed" | "shipped" | "delivered" | "cancelled";
export type PaymentProviderKind = "test-adapter" | "razorpay";
export type ReturnStatus = "requested" | "approved" | "rejected" | "refunded";

export class InsufficientStockError extends Error {
  readonly code = "INSUFFICIENT_STOCK" as const;
  readonly productId: string;
  readonly available: number;

  constructor(message: string, productId: string, available: number) {
    super(message);
    this.productId = productId;
    this.available = available;
  }
}

export interface GuestCustomerAddress {
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  readonly addressLine1: string;
  readonly addressLine2?: string;
  readonly city: string;
  readonly state: string;
  readonly pinCode: string;
}

export interface OrderHistoryEvent {
  readonly at: string;
  readonly event: string;
  readonly status: OrderStatus;
  readonly note: string;
}

export interface ReturnLineItem {
  readonly productId: string;
  readonly size?: string;
  readonly quantity: number;
}

export interface ReturnRequestRecord {
  readonly id: string;
  readonly rmaNumber: string;
  readonly orderId: string;
  readonly resolutionType: "return_refund" | "exchange";
  readonly reason: string;
  readonly items: readonly ReturnLineItem[];
  readonly requestedRefundPaise: number;
  readonly approvedRefundPaise: number;
  readonly status: ReturnStatus;
  readonly merchantNote: string;
  readonly restocked: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface StoredOrderRecord {
  readonly id: string;
  readonly orderNumber: string;
  readonly accessToken: string;
  readonly idempotencyKey: string;
  readonly provider: PaymentProviderKind;
  readonly providerOrderId: string;
  readonly paymentId?: string;
  readonly status: OrderStatus;
  readonly fulfilmentStatus: FulfilmentStatus;
  readonly carrierName?: string;
  readonly trackingNumber?: string;
  readonly shippingMethod: ShippingMethod;
  readonly taxPaise: number;
  readonly shippedAt?: string;
  readonly deliveredAt?: string;
  readonly cancelledAt?: string;
  readonly stockDecremented: boolean;
  readonly customer: GuestCustomerAddress;
  readonly quote: AuthoritativeQuote;
  readonly processedEventIds: readonly string[];
  readonly confirmationEmailStatus: "not_sent" | "local_test_adapter" | "provider_dispatched";
  readonly history: readonly OrderHistoryEvent[];
  readonly returns: readonly ReturnRequestRecord[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

function hashAccessToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

export function signTestAdapterPayment(providerOrderId: string, paymentId: string): string {
  const secret = process.env.TEST_ADAPTER_SECRET || "aruvi-local-test-adapter-hmac";
  return crypto
    .createHmac("sha256", secret)
    .update(`${providerOrderId}|${paymentId}`)
    .digest("hex");
}

export function verifyRazorpayOrTestSignature(
  provider: PaymentProviderKind,
  providerOrderId: string,
  paymentId: string,
  signature: string
): boolean {
  const secret =
    provider === "razorpay"
      ? process.env.RAZORPAY_KEY_SECRET
      : process.env.TEST_ADAPTER_SECRET || "aruvi-local-test-adapter-hmac";
  if (!secret || !signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${providerOrderId}|${paymentId}`)
    .digest("hex");
  if (expected.length !== signature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(signature, "utf8"));
}

interface SqlOrderRow {
  id: string;
  order_number: string;
  idempotency_key: string;
  access_token_hash: string;
  provider: PaymentProviderKind;
  provider_order_id: string;
  payment_id: string | null;
  status: OrderStatus;
  fulfilment_status?: FulfilmentStatus;
  carrier_name?: string | null;
  tracking_number?: string | null;
  shipping_method?: ShippingMethod;
  tax_paise?: number;
  shipped_at?: string | null;
  delivered_at?: string | null;
  cancelled_at?: string | null;
  stock_decremented: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address_json: string;
  quote_json: string;
  confirmation_email_status: "not_sent" | "local_test_adapter" | "provider_dispatched";
  created_at: string;
  updated_at: string;
}

interface SqlPaymentEventRow {
  event_id: string;
  event_type: string;
  status: OrderStatus;
  note: string;
  created_at: string;
}

interface SqlReturnRow {
  id: string;
  rma_number: string;
  order_id: string;
  resolution_type: "return_refund" | "exchange";
  reason: string;
  items_json: string;
  requested_refund_paise: number;
  approved_refund_paise: number;
  status: ReturnStatus;
  merchant_note: string;
  restocked: number;
  created_at: string;
  updated_at: string;
}

function hydrateReturnRow(row: SqlReturnRow): ReturnRequestRecord {
  return {
    id: row.id,
    rmaNumber: row.rma_number,
    orderId: row.order_id,
    resolutionType: row.resolution_type,
    reason: row.reason,
    items: JSON.parse(row.items_json) as ReturnLineItem[],
    requestedRefundPaise: row.requested_refund_paise,
    approvedRefundPaise: row.approved_refund_paise,
    status: row.status,
    merchantNote: row.merchant_note,
    restocked: row.restocked === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function hydrateOrderRow(
  db: DatabaseSync,
  row: SqlOrderRow,
  plaintextAccessToken = ""
): StoredOrderRecord {
  const events = db
    .prepare(
      "SELECT event_id, event_type, status, note, created_at FROM payment_events WHERE order_id = ? ORDER BY created_at ASC"
    )
    .all(row.id) as unknown as SqlPaymentEventRow[];

  const returnRows = db
    .prepare("SELECT * FROM return_requests WHERE order_id = ? ORDER BY created_at DESC")
    .all(row.id) as unknown as SqlReturnRow[];

  const address = JSON.parse(row.shipping_address_json) as Omit<
    GuestCustomerAddress,
    "fullName" | "email" | "phone"
  >;
  const quote = JSON.parse(row.quote_json) as AuthoritativeQuote;

  return {
    id: row.id,
    orderNumber: row.order_number,
    accessToken: plaintextAccessToken,
    idempotencyKey: row.idempotency_key,
    provider: row.provider,
    providerOrderId: row.provider_order_id,
    paymentId: row.payment_id ?? undefined,
    status: row.status,
    fulfilmentStatus: row.fulfilment_status ?? "unfulfilled",
    carrierName: row.carrier_name ?? undefined,
    trackingNumber: row.tracking_number ?? undefined,
    shippingMethod: row.shipping_method ?? "standard",
    taxPaise: row.tax_paise ?? quote.includedGstPaise ?? 0,
    shippedAt: row.shipped_at ?? undefined,
    deliveredAt: row.delivered_at ?? undefined,
    cancelledAt: row.cancelled_at ?? undefined,
    stockDecremented: row.stock_decremented === 1,
    customer: {
      fullName: row.customer_name,
      email: row.customer_email,
      phone: row.customer_phone,
      ...address,
    },
    quote,
    processedEventIds: events.map((e) => e.event_id),
    confirmationEmailStatus: row.confirmation_email_status,
    history: events.map((e) => ({
      at: e.created_at,
      event: e.event_type,
      status: e.status,
      note: e.note,
    })),
    returns: returnRows.map(hydrateReturnRow),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function expireStaleReservations(db: DatabaseSync, nowIso = new Date().toISOString()): number {
  const res = db
    .prepare(
      `UPDATE stock_reservations
       SET released_at = ?
       WHERE released_at IS NULL AND expires_at <= ?`
    )
    .run(nowIso, nowIso);
  return Number(res.changes ?? 0);
}

export async function getReservedStockCounts(): Promise<Map<string, number>> {
  const db = getDb();
  const now = new Date().toISOString();
  expireStaleReservations(db, now);

  const map = new Map<string, number>();
  const decrementedRows = db
    .prepare(
      `SELECT oi.product_id, SUM(oi.quantity) AS total_qty
       FROM order_items oi
       INNER JOIN orders o ON o.id = oi.order_id
       WHERE o.stock_decremented = 1 AND o.fulfilment_status != 'cancelled'
       GROUP BY oi.product_id`
    )
    .all() as unknown as { product_id: string; total_qty: number }[];
  for (const row of decrementedRows) {
    map.set(row.product_id, Number(row.total_qty) || 0);
  }

  const activeRes = db
    .prepare(
      `SELECT product_id, SUM(quantity) AS res_qty
       FROM stock_reservations
       WHERE released_at IS NULL AND expires_at > ?
       GROUP BY product_id`
    )
    .all(now) as unknown as { product_id: string; res_qty: number }[];
  for (const row of activeRes) {
    map.set(row.product_id, (map.get(row.product_id) ?? 0) + (Number(row.res_qty) || 0));
  }
  return map;
}

export async function getLiveVariantAvailabilityMap(): Promise<Map<string, number>> {
  const db = getDb();
  const now = new Date().toISOString();
  expireStaleReservations(db, now);

  const variants = db
    .prepare("SELECT product_id, size_label, stock_qty FROM product_variants")
    .all() as unknown as { product_id: string; size_label: string; stock_qty: number }[];

  const map = new Map<string, number>();
  if (variants.length === 0) return map;

  const activeRes = db
    .prepare(
      `SELECT product_id, variant_size, SUM(quantity) AS res_qty
       FROM stock_reservations
       WHERE released_at IS NULL AND expires_at > ?
       GROUP BY product_id, variant_size`
    )
    .all(now) as unknown as { product_id: string; variant_size: string; res_qty: number }[];

  const reservedByKey = new Map<string, number>();
  for (const r of activeRes) {
    reservedByKey.set(`${r.product_id}:${r.variant_size}`, Number(r.res_qty) || 0);
  }

  for (const v of variants) {
    const key = `${v.product_id}:${v.size_label}`;
    const remaining = Math.max(0, Number(v.stock_qty) - (reservedByKey.get(key) ?? 0));
    map.set(key, remaining);
  }
  return map;
}

export async function createOrderRecord(params: {
  idempotencyKey: string;
  provider: PaymentProviderKind;
  providerOrderId: string;
  customer: GuestCustomerAddress;
  quote: AuthoritativeQuote;
  reservationTtlMs?: number;
}): Promise<{ order: StoredOrderRecord; reusedExisting: boolean }> {
  return runInTransaction((db) => {
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    expireStaleReservations(db, now);

    const existing = db
      .prepare(
        `SELECT * FROM orders
         WHERE idempotency_key = ? AND status IN ('pending', 'paid')
         LIMIT 1`
      )
      .get(params.idempotencyKey) as unknown as SqlOrderRow | undefined;

    if (existing) {
      const rotatedToken = crypto.randomBytes(16).toString("hex");
      db.prepare("UPDATE orders SET access_token_hash = ?, updated_at = ? WHERE id = ?").run(
        hashAccessToken(rotatedToken),
        now,
        existing.id
      );
      return {
        order: hydrateOrderRow(db, existing, rotatedToken),
        reusedExisting: true,
      };
    }

    // Aggregate quantities per variant to check atomic DB stock & reserve together
    const requestedVariants = new Map<string, { productId: string; sizeKey: string; qty: number; name: string }>();
    for (const item of params.quote.items) {
      const sizeKey = item.size ?? "one-size";
      const k = `${item.productId}:${sizeKey}`;
      const cur = requestedVariants.get(k);
      if (cur) {
        cur.qty += item.quantity;
      } else {
        requestedVariants.set(k, {
          productId: item.productId,
          sizeKey,
          qty: item.quantity,
          name: item.name,
        });
      }
    }

    for (const reqVar of requestedVariants.values()) {
      const variantRow = db
        .prepare(
          "SELECT stock_qty FROM product_variants WHERE product_id = ? AND size_label = ?"
        )
        .get(reqVar.productId, reqVar.sizeKey) as { stock_qty: number } | undefined;

      if (variantRow) {
        const resRow = db
          .prepare(
            `SELECT COALESCE(SUM(quantity), 0) AS reserved
             FROM stock_reservations
             WHERE product_id = ? AND variant_size = ? AND released_at IS NULL AND expires_at > ?`
          )
          .get(reqVar.productId, reqVar.sizeKey, now) as { reserved: number };
        const available = Math.max(0, Number(variantRow.stock_qty) - Number(resRow?.reserved ?? 0));
        if (available < reqVar.qty) {
          throw new InsufficientStockError(
            `${reqVar.name} has ${available} unit${available === 1 ? "" : "s"} available right now.`,
            reqVar.productId,
            available
          );
        }
      }
    }

    const id = crypto.randomUUID();
    const countRow = db.prepare("SELECT COUNT(*) AS cnt FROM orders").get() as { cnt: number };
    const seq = Number(countRow?.cnt ?? 0) + 1;
    const orderNumber = `ARV-${String(seq).padStart(5, "0")}`;
    const accessToken = crypto.randomBytes(16).toString("hex");
    const accessTokenHash = hashAccessToken(accessToken);

    db.prepare(
      `INSERT INTO orders (
        id, order_number, idempotency_key, access_token_hash, provider,
        provider_order_id, payment_id, status, fulfilment_status, shipping_method,
        tax_paise, stock_decremented,
        customer_name, customer_email, customer_phone,
        shipping_address_json, quote_json,
        subtotal_paise, discount_paise, shipping_paise, grand_total_paise,
        confirmation_email_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, 'pending', 'unfulfilled', ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'not_sent', ?, ?)`
    ).run(
      id,
      orderNumber,
      params.idempotencyKey,
      accessTokenHash,
      params.provider,
      params.providerOrderId,
      params.quote.shippingMethod,
      params.quote.includedGstPaise,
      params.customer.fullName,
      params.customer.email,
      params.customer.phone,
      JSON.stringify({
        addressLine1: params.customer.addressLine1,
        addressLine2: params.customer.addressLine2,
        city: params.customer.city,
        state: params.customer.state,
        pinCode: params.customer.pinCode,
      }),
      JSON.stringify(params.quote),
      params.quote.subtotalPaise,
      params.quote.discountPaise,
      params.quote.shippingPaise,
      params.quote.grandTotalPaise,
      now,
      now
    );

    const insertItem = db.prepare(
      `INSERT INTO order_items (
        order_id, product_id, product_name, variant_size,
        quantity, unit_price_paise, discount_paise, line_total_paise, bundle_group_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const expiresAt = new Date(nowMs + (params.reservationTtlMs ?? 15 * 60 * 1000)).toISOString();
    const insertRes = db.prepare(
      `INSERT INTO stock_reservations (
        id, order_id, product_id, variant_size, quantity, expires_at, released_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`
    );

    for (const item of params.quote.items) {
      insertItem.run(
        id,
        item.productId,
        item.name,
        item.size ?? null,
        item.quantity,
        item.unitPricePaise,
        item.discountPaise,
        item.lineTotalPaise,
        item.bundleGroupId ?? null
      );
    }

    for (const reqVar of requestedVariants.values()) {
      insertRes.run(
        crypto.randomUUID(),
        id,
        reqVar.productId,
        reqVar.sizeKey,
        reqVar.qty,
        expiresAt,
        now
      );
    }

    db.prepare(
      `INSERT INTO payment_events (event_id, order_id, event_type, status, note, created_at)
       VALUES (?, ?, 'order.created', 'pending', ?, ?)`
    ).run(
      `create_${id}`,
      id,
      `Session opened via ${params.provider} (${params.providerOrderId}); inventory reserved until ${expiresAt}.`,
      now
    );

    const inserted = db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(id) as unknown as SqlOrderRow;
    return {
      order: hydrateOrderRow(db, inserted, accessToken),
      reusedExisting: false,
    };
  });
}

export async function getOrderByIdAuthorized(
  orderId: string,
  accessToken: string | null
): Promise<StoredOrderRecord | null> {
  if (!accessToken) return null;
  const db = getDb();
  const found = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as unknown as
    | SqlOrderRow
    | undefined;
  if (!found) return null;

  const expectedHash = found.access_token_hash;
  const givenHash = hashAccessToken(accessToken);
  if (expectedHash.length !== givenHash.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(expectedHash, "utf8"), Buffer.from(givenHash, "utf8"))) {
    return null;
  }
  return hydrateOrderRow(db, found, accessToken);
}

export async function lookupOrderForCustomer(
  orderNumber: string,
  email: string
): Promise<StoredOrderRecord | null> {
  const cleanOrderNumber = orderNumber.trim().toUpperCase();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanOrderNumber || !cleanEmail) return null;

  return runInTransaction((db) => {
    const found = db
      .prepare("SELECT * FROM orders WHERE UPPER(order_number) = ? AND LOWER(customer_email) = ?")
      .get(cleanOrderNumber, cleanEmail) as unknown as SqlOrderRow | undefined;
    if (!found) return null;

    const freshToken = crypto.randomBytes(16).toString("hex");
    db.prepare("UPDATE orders SET access_token_hash = ?, updated_at = ? WHERE id = ?").run(
      hashAccessToken(freshToken),
      new Date().toISOString(),
      found.id
    );
    return hydrateOrderRow(db, found, freshToken);
  });
}

export async function transitionOrderState(params: {
  orderId?: string;
  providerOrderId?: string;
  eventId: string;
  nextStatus: OrderStatus;
  paymentId?: string;
  note: string;
}): Promise<{
  ok: boolean;
  duplicateIgnored?: boolean;
  order?: StoredOrderRecord;
  error?: string;
}> {
  return runInTransaction((db) => {
    const current = (
      params.orderId
        ? db.prepare("SELECT * FROM orders WHERE id = ?").get(params.orderId)
        : db.prepare("SELECT * FROM orders WHERE provider_order_id = ?").get(params.providerOrderId ?? "")
    ) as unknown as SqlOrderRow | undefined;

    if (!current) {
      return { ok: false, error: "Order not found." };
    }

    const dupEvent = db
      .prepare("SELECT event_id FROM payment_events WHERE event_id = ?")
      .get(params.eventId) as { event_id: string } | undefined;
    if (dupEvent) {
      return {
        ok: true,
        duplicateIgnored: true,
        order: hydrateOrderRow(db, current),
      };
    }

    if (current.status === "paid" && params.nextStatus === "paid") {
      db.prepare(
        `INSERT INTO payment_events (event_id, order_id, event_type, status, note, created_at)
         VALUES (?, ?, 'order.duplicate_paid_ignored', 'paid', ?, ?)`
      ).run(params.eventId, current.id, params.note, new Date().toISOString());
      return {
        ok: true,
        duplicateIgnored: true,
        order: hydrateOrderRow(db, current),
      };
    }

    if (current.status === "paid" && params.nextStatus !== "paid") {
      return {
        ok: true,
        duplicateIgnored: true,
        order: hydrateOrderRow(db, current),
      };
    }

    const now = new Date().toISOString();
    const becomesPaid = params.nextStatus === "paid";

    if (becomesPaid || params.nextStatus === "failed" || params.nextStatus === "cancelled") {
      db.prepare(
        "UPDATE stock_reservations SET released_at = ? WHERE order_id = ? AND released_at IS NULL"
      ).run(now, current.id);
    }

    if (params.nextStatus === "pending") {
      // Fresh retry re-reserves items for 15 minutes
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      const items = db
        .prepare("SELECT product_id, variant_size, quantity FROM order_items WHERE order_id = ?")
        .all(current.id) as { product_id: string; variant_size: string | null; quantity: number }[];
      expireStaleReservations(db, now);
      db.prepare("DELETE FROM stock_reservations WHERE order_id = ?").run(current.id);
      const insertRes = db.prepare(
        `INSERT INTO stock_reservations (
          id, order_id, product_id, variant_size, quantity, expires_at, released_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`
      );
      for (const item of items) {
        const sizeKey = item.variant_size || "one-size";
        const variantRow = db
          .prepare("SELECT stock_qty FROM product_variants WHERE product_id = ? AND size_label = ?")
          .get(item.product_id, sizeKey) as { stock_qty: number } | undefined;
        if (variantRow) {
          const resRow = db
            .prepare(
              `SELECT COALESCE(SUM(quantity), 0) AS reserved
               FROM stock_reservations
               WHERE product_id = ? AND variant_size = ? AND released_at IS NULL AND expires_at > ?`
            )
            .get(item.product_id, sizeKey, now) as { reserved: number };
          const avail = Math.max(0, Number(variantRow.stock_qty) - Number(resRow?.reserved ?? 0));
          if (avail < item.quantity) {
            return {
              ok: false,
              error: `Insufficient stock remaining to retry item ${item.product_id}.`,
            };
          }
        }
        insertRes.run(crypto.randomUUID(), current.id, item.product_id, sizeKey, item.quantity, expiresAt, now);
      }
    }

    let nextStockDecremented = current.stock_decremented;
    let nextNote = params.note;
    if (becomesPaid && current.stock_decremented === 0) {
      const items = db
        .prepare("SELECT product_id, variant_size, quantity FROM order_items WHERE order_id = ?")
        .all(current.id) as { product_id: string; variant_size: string | null; quantity: number }[];

      let conflictFound = false;
      for (const item of items) {
        const sizeKey = item.variant_size || "one-size";
        const variantRow = db
          .prepare("SELECT stock_qty FROM product_variants WHERE product_id = ? AND size_label = ?")
          .get(item.product_id, sizeKey) as { stock_qty: number } | undefined;
        if (variantRow && Number(variantRow.stock_qty) < item.quantity) {
          conflictFound = true;
        }
      }

      if (conflictFound) {
        nextNote = `${params.note} [Late capture / manual stock reconciliation required — inventory already committed]`;
      } else {
        for (const item of items) {
          const sizeKey = item.variant_size || "one-size";
          db.prepare(
            `UPDATE product_variants
             SET stock_qty = MAX(0, stock_qty - ?)
             WHERE product_id = ? AND size_label = ?`
          ).run(item.quantity, item.product_id, sizeKey);
        }
        nextStockDecremented = 1;
      }
    }

    const newProviderOrderId =
      params.nextStatus === "pending"
        ? `ord_retry_${crypto.randomBytes(6).toString("hex")}`
        : current.provider_order_id;
    const nextEmailStatus = becomesPaid
      ? current.provider === "razorpay"
        ? "provider_dispatched"
        : "local_test_adapter"
      : current.confirmation_email_status;

    db.prepare(
      `UPDATE orders SET
         status = ?,
         fulfilment_status = CASE WHEN ? = 'cancelled' THEN 'cancelled' ELSE fulfilment_status END,
         cancelled_at = CASE WHEN ? = 'cancelled' THEN ? ELSE cancelled_at END,
         provider_order_id = ?,
         payment_id = COALESCE(?, payment_id),
         stock_decremented = ?,
         confirmation_email_status = ?,
         updated_at = ?
       WHERE id = ?`
    ).run(
      params.nextStatus,
      params.nextStatus,
      params.nextStatus,
      now,
      newProviderOrderId,
      params.paymentId ?? null,
      nextStockDecremented,
      nextEmailStatus,
      now,
      current.id
    );

    db.prepare(
      `INSERT INTO payment_events (event_id, order_id, event_type, status, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      params.eventId,
      current.id,
      `order.${params.nextStatus}`,
      params.nextStatus,
      nextNote,
      now
    );

    const updated = db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(current.id) as unknown as SqlOrderRow;
    return {
      ok: true,
      duplicateIgnored: false,
      order: hydrateOrderRow(db, updated),
    };
  });
}

export async function cancelOrderAuthorized(
  orderId: string,
  accessToken: string | null,
  reason: string
): Promise<{ ok: boolean; error?: string; order?: StoredOrderRecord }> {
  const verified = await getOrderByIdAuthorized(orderId, accessToken);
  if (!verified) return { ok: false, error: "Order not found or unauthorized." };

  if (verified.fulfilmentStatus === "shipped" || verified.fulfilmentStatus === "delivered") {
    return {
      ok: false,
      error: "Orders that have already shipped cannot be cancelled; submit a return request after delivery.",
    };
  }
  if (verified.fulfilmentStatus === "cancelled") {
    return { ok: true, order: verified };
  }

  return runInTransaction((db) => {
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE stock_reservations SET released_at = ? WHERE order_id = ? AND released_at IS NULL"
    ).run(now, verified.id);

    if (verified.stockDecremented) {
      const items = db
        .prepare("SELECT product_id, variant_size, quantity FROM order_items WHERE order_id = ?")
        .all(verified.id) as { product_id: string; variant_size: string | null; quantity: number }[];
      for (const item of items) {
        const sizeKey = item.variant_size || "one-size";
        db.prepare(
          "UPDATE product_variants SET stock_qty = stock_qty + ? WHERE product_id = ? AND size_label = ?"
        ).run(item.quantity, item.product_id, sizeKey);
      }
    }

    db.prepare(
      `UPDATE orders
       SET status = 'cancelled', fulfilment_status = 'cancelled', cancelled_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(now, now, verified.id);

    db.prepare(
      `INSERT INTO payment_events (event_id, order_id, event_type, status, note, created_at)
       VALUES (?, ?, 'order.cancelled_by_customer', 'cancelled', ?, ?)`
    ).run(`cust_cancel_${crypto.randomBytes(6).toString("hex")}`, verified.id, reason || "Cancelled by customer", now);

    const updated = db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(verified.id) as unknown as SqlOrderRow;
    return { ok: true, order: hydrateOrderRow(db, updated, accessToken ?? "") };
  });
}

export async function createReturnRequestAuthorized(params: {
  orderId: string;
  accessToken: string | null;
  resolutionType: "return_refund" | "exchange";
  reason: string;
  items: readonly ReturnLineItem[];
}): Promise<{ ok: boolean; error?: string; returnRequest?: ReturnRequestRecord }> {
  const verified = await getOrderByIdAuthorized(params.orderId, params.accessToken);
  if (!verified) return { ok: false, error: "Order not found or unauthorized." };

  if (verified.status !== "paid" || verified.fulfilmentStatus !== "delivered") {
    return {
      ok: false,
      error: "Returns are eligible only after order payment is verified and delivery is confirmed.",
    };
  }

  return runInTransaction((db) => {
    const existingActive = db
      .prepare(
        "SELECT id FROM return_requests WHERE order_id = ? AND status IN ('requested', 'approved', 'refunded')"
      )
      .all(verified.id) as { id: string }[];
    if (existingActive.length > 0) {
      return { ok: false, error: "An active or completed return already exists for this order." };
    }

    let requestedRefundPaise = 0;
    const validItems: ReturnLineItem[] = [];
    for (const reqItem of params.items) {
      const matched = verified.quote.items.find(
        (q) => q.productId === reqItem.productId && (q.size ?? undefined) === (reqItem.size ?? undefined)
      );
      if (!matched) {
        return { ok: false, error: `Item ${reqItem.productId} does not belong to this order.` };
      }
      if (reqItem.quantity < 1 || reqItem.quantity > matched.quantity) {
        return { ok: false, error: `Invalid return quantity for ${matched.name}.` };
      }
      const perUnitPaid = Math.round(matched.lineTotalPaise / matched.quantity);
      requestedRefundPaise += perUnitPaid * reqItem.quantity;
      validItems.push({
        productId: matched.productId,
        size: matched.size,
        quantity: reqItem.quantity,
      });
    }

    if (validItems.length === 0) {
      return { ok: false, error: "Select at least one delivered item to return." };
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const countRow = db.prepare("SELECT COUNT(*) AS cnt FROM return_requests").get() as { cnt: number };
    const rmaNumber = `ARV-RMA-${String(Number(countRow?.cnt ?? 0) + 1).padStart(4, "0")}`;

    db.prepare(
      `INSERT INTO return_requests (
        id, rma_number, order_id, resolution_type, reason, items_json,
        requested_refund_paise, approved_refund_paise, status, merchant_note, restocked, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'requested', '', 0, ?, ?)`
    ).run(
      id,
      rmaNumber,
      verified.id,
      params.resolutionType,
      params.reason.trim(),
      JSON.stringify(validItems),
      requestedRefundPaise,
      now,
      now
    );

    const row = db
      .prepare("SELECT * FROM return_requests WHERE id = ?")
      .get(id) as unknown as SqlReturnRow;
    return { ok: true, returnRequest: hydrateReturnRow(row) };
  });
}

export function fulfilOrderAdmin(params: {
  orderId: string;
  fulfilmentStatus: FulfilmentStatus;
  carrierName?: string;
  trackingNumber?: string;
  actor: string;
}): { ok: boolean; error?: string; order?: StoredOrderRecord } {
  return runInTransaction((db) => {
    const current = db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(params.orderId) as unknown as SqlOrderRow | undefined;
    if (!current) return { ok: false, error: "Order not found." };

    if (
      params.fulfilmentStatus !== "cancelled" &&
      current.status !== "paid"
    ) {
      return {
        ok: false,
        error: "Only paid orders can advance to packed, shipped, or delivered.",
      };
    }

    if (params.fulfilmentStatus === "shipped" && !params.trackingNumber?.trim()) {
      return { ok: false, error: "Carrier tracking number is required to mark an order shipped." };
    }

    const now = new Date().toISOString();
    const shippedAt =
      params.fulfilmentStatus === "shipped" ? current.shipped_at || now : current.shipped_at ?? null;
    const deliveredAt =
      params.fulfilmentStatus === "delivered"
        ? current.delivered_at || now
        : current.delivered_at ?? null;

    db.prepare(
      `UPDATE orders SET
         fulfilment_status = ?,
         carrier_name = COALESCE(?, carrier_name),
         tracking_number = COALESCE(?, tracking_number),
         shipped_at = ?,
         delivered_at = ?,
         updated_at = ?
       WHERE id = ?`
    ).run(
      params.fulfilmentStatus,
      params.carrierName?.trim() || null,
      params.trackingNumber?.trim() || null,
      shippedAt,
      deliveredAt,
      now,
      current.id
    );

    db.prepare(
      `INSERT INTO admin_audit_logs (actor, action, target_type, target_id, payload_json, created_at)
       VALUES (?, 'order.fulfilment_updated', 'order', ?, ?, ?)`
    ).run(
      params.actor,
      current.id,
      JSON.stringify({
        fulfilmentStatus: params.fulfilmentStatus,
        carrierName: params.carrierName ?? null,
        trackingNumber: params.trackingNumber ?? null,
      }),
      now
    );

    const updated = db
      .prepare("SELECT * FROM orders WHERE id = ?")
      .get(current.id) as unknown as SqlOrderRow;
    return { ok: true, order: hydrateOrderRow(db, updated) };
  });
}

export function processReturnAdmin(params: {
  returnId: string;
  status: ReturnStatus;
  approvedRefundPaise?: number;
  merchantNote?: string;
  restock?: boolean;
  actor: string;
}): { ok: boolean; error?: string; returnRequest?: ReturnRequestRecord } {
  return runInTransaction((db) => {
    const current = db
      .prepare("SELECT * FROM return_requests WHERE id = ?")
      .get(params.returnId) as unknown as SqlReturnRow | undefined;
    if (!current) return { ok: false, error: "Return request not found." };

    const refundAmount =
      typeof params.approvedRefundPaise === "number"
        ? Math.min(current.requested_refund_paise, Math.max(0, Math.round(params.approvedRefundPaise)))
        : current.approved_refund_paise || current.requested_refund_paise;

    const now = new Date().toISOString();
    const shouldRestock = Boolean(params.restock) && current.restocked === 0 && (params.status === "approved" || params.status === "refunded");

    if (shouldRestock) {
      const items = JSON.parse(current.items_json) as ReturnLineItem[];
      for (const item of items) {
        const sizeKey = item.size || "one-size";
        db.prepare(
          "UPDATE product_variants SET stock_qty = stock_qty + ? WHERE product_id = ? AND size_label = ?"
        ).run(item.quantity, item.productId, sizeKey);
      }
    }

    db.prepare(
      `UPDATE return_requests SET
         status = ?,
         approved_refund_paise = ?,
         merchant_note = ?,
         restocked = CASE WHEN ? = 1 THEN 1 ELSE restocked END,
         updated_at = ?
       WHERE id = ?`
    ).run(
      params.status,
      params.status === "rejected" ? 0 : refundAmount,
      (params.merchantNote ?? current.merchant_note).trim(),
      shouldRestock ? 1 : 0,
      now,
      current.id
    );

    db.prepare(
      `INSERT INTO admin_audit_logs (actor, action, target_type, target_id, payload_json, created_at)
       VALUES (?, 'return.processed', 'return_request', ?, ?, ?)`
    ).run(
      params.actor,
      current.id,
      JSON.stringify({
        status: params.status,
        approvedRefundPaise: params.status === "rejected" ? 0 : refundAmount,
        restocked: shouldRestock,
      }),
      now
    );

    const updated = db
      .prepare("SELECT * FROM return_requests WHERE id = ?")
      .get(current.id) as unknown as SqlReturnRow;
    return { ok: true, returnRequest: hydrateReturnRow(updated) };
  });
}

export function createEnquiryRecord(params: {
  customerName: string;
  contactChannel: string;
  message: string;
  items?: readonly unknown[];
}): { id: string; createdAt: string } {
  const db = getDb();
  const id = `ENQ-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO enquiries (id, customer_name, contact_channel, message, items_json, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?)`
  ).run(
    id,
    params.customerName.trim(),
    params.contactChannel.trim(),
    params.message.trim(),
    JSON.stringify(params.items ?? []),
    createdAt
  );
  return { id, createdAt };
}

export function upsertNewsletterSubscriptionRecord(
  email: string,
  status: "recorded_local" | "sent_to_provider"
): { alreadySubscribed: boolean } {
  const db = getDb();
  const clean = email.trim().toLowerCase();
  const existing = db
    .prepare("SELECT unsubscribed FROM newsletter_subscriptions WHERE email = ?")
    .get(clean) as { unsubscribed?: number } | undefined;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO newsletter_subscriptions (email, status, unsubscribed, unsubscribed_at, created_at, updated_at)
     VALUES (?, ?, 0, NULL, ?, ?)
     ON CONFLICT(email) DO UPDATE SET
       status = excluded.status,
       unsubscribed = 0,
       unsubscribed_at = NULL,
       updated_at = excluded.updated_at`
  ).run(clean, status, now, now);

  return { alreadySubscribed: Boolean(existing && existing.unsubscribed === 0) };
}

export function unsubscribeNewsletterRecord(email: string): boolean {
  const db = getDb();
  const clean = email.trim().toLowerCase();
  const now = new Date().toISOString();
  const res = db
    .prepare(
      "UPDATE newsletter_subscriptions SET unsubscribed = 1, unsubscribed_at = ?, updated_at = ? WHERE email = ? AND unsubscribed = 0"
    )
    .run(now, now, clean);
  return Number(res.changes ?? 0) > 0;
}

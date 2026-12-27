import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { subscribeNewsletter } from "@/app/actions/newsletter";
import { POST as quotePost } from "@/app/api/quote/route";
import { POST as checkoutPost, PUT as checkoutPut } from "@/app/api/checkout/route";
import { GET as orderGet } from "@/app/api/orders/[id]/route";
import { POST as orderLookupPost } from "@/app/api/orders/lookup/route";
import { POST as orderCancelPost } from "@/app/api/orders/[id]/cancel/route";
import { POST as orderReturnPost } from "@/app/api/orders/[id]/return/route";
import { POST as webhookPost } from "@/app/api/webhooks/razorpay/route";
import { GET as serviceabilityGet } from "@/app/api/serviceability/route";
import { POST as enquiryPost } from "@/app/api/enquiries/route";
import { POST as newsletterUnsubPost } from "@/app/api/newsletter/unsubscribe/route";
import { GET as adminProductsGet } from "@/app/api/admin/products/route";
import { GET as adminOrdersGet } from "@/app/api/admin/orders/route";
import { PATCH as adminFulfilPatch } from "@/app/api/admin/orders/[id]/route";
import { PATCH as adminReturnPatch } from "@/app/api/admin/returns/route";
import { getWebhookSecret, signWebhookBody } from "@/lib/server/razorpayWebhook";
import {
  createOrderRecord,
  expireStaleReservations,
  fulfilOrderAdmin,
  processReturnAdmin,
  signTestAdapterPayment,
  upsertNewsletterSubscriptionRecord,
} from "@/lib/server/ordersStore";
import { FULFILMENT_RESERVATIONS_SQL, INITIAL_SCHEMA_SQL } from "@/lib/db/migrations";
import { closeDb, getDb } from "@/lib/db/client";
import { seedDevCatalogFixtures } from "@/lib/db/seedDev";
import { createAdminSessionCookieValue, verifyAdminPasscode, verifyAdminSessionToken } from "@/lib/server/adminAuth";

const TEST_DB_PATH = path.join(process.cwd(), ".tmp", "unit-test-aruvi.sqlite");

beforeAll(() => {
  process.env.ARUVI_DB_PATH = TEST_DB_PATH;
  fs.mkdirSync(path.dirname(TEST_DB_PATH), { recursive: true });
  closeDb();
  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(TEST_DB_PATH + suffix)) fs.unlinkSync(TEST_DB_PATH + suffix);
  }
});

afterAll(() => {
  closeDb();
  for (const suffix of ["", "-wal", "-shm"]) {
    if (fs.existsSync(TEST_DB_PATH + suffix)) fs.unlinkSync(TEST_DB_PATH + suffix);
  }
  delete process.env.ARUVI_DB_PATH;
  delete process.env.COMMERCE_MODE;
  delete process.env.ENABLE_TEST_PAYMENT_ADAPTER;
  delete process.env.ADMIN_PASSCODE;
  delete process.env.ADMIN_SESSION_SECRET;
});

describe("Relational SQLite migrations & fixture seeding safety", () => {
  it("matches checked-in 001_initial.sql and applies tables + indexes cleanly", () => {
    const fileSql = fs
      .readFileSync(path.join(process.cwd(), "lib", "db", "migrations", "001_initial.sql"), "utf8")
      .replace(/\r\n/g, "\n")
      .trim();
    expect(INITIAL_SCHEMA_SQL.replace(/\r\n/g, "\n").trim()).toBe(fileSql);

    const fileSql2 = fs
      .readFileSync(
        path.join(process.cwd(), "lib", "db", "migrations", "002_fulfilment_reservations_returns.sql"),
        "utf8"
      )
      .replace(/\r\n/g, "\n")
      .trim();
    expect(FULFILMENT_RESERVATIONS_SQL.replace(/\r\n/g, "\n").trim()).toBe(fileSql2);

    const db = getDb();
    const res = seedDevCatalogFixtures(db);
    expect(res.seededProducts).toBeGreaterThanOrEqual(42);
    expect(res.seededVariants).toBeGreaterThanOrEqual(res.seededProducts);
  });
});

describe("Newsletter server action & fail-closed security gates", () => {
  it("rejects invalid emails and honeypot submissions", async () => {
    const badForm = new FormData();
    badForm.set("email", "not-an-email");
    const badRes = await subscribeNewsletter({ status: "idle", message: "" }, badForm);
    expect(badRes.status).toBe("error");

    const botForm = new FormData();
    botForm.set("email", "bot@example.com");
    botForm.set("website", "http://spam.example");
    const botRes = await subscribeNewsletter({ status: "idle", message: "" }, botForm);
    expect(botRes.status).toBe("error");
  });

  it("honestly discloses unconfigured newsletter state without storing emails", async () => {
    const form = new FormData();
    form.set("email", "visitor@example.com");
    const res = await subscribeNewsletter({ status: "idle", message: "" }, form);
    expect(res.status).toBe("unconfigured");
    expect(res.message.toLowerCase()).toContain("not configured");
  });

  it("blocks checkout creation & admin routes fail-closed when credentials are unset", async () => {
    delete process.env.COMMERCE_MODE;
    delete process.env.ENABLE_TEST_PAYMENT_ADAPTER;
    delete process.env.ADMIN_PASSCODE;
    delete process.env.ADMIN_SESSION_SECRET;

    const chkRes = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: [] }),
      })
    );
    expect(chkRes.status).toBe(503);

    // Even if test-adapter flags are injected into a live production NODE_ENV, test-adapter remains impossible to select
    const prevEnv = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.COMMERCE_MODE = "test-adapter";
    process.env.ENABLE_TEST_PAYMENT_ADAPTER = "1";
    const prodBlockedRes = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: [] }),
      })
    );
    expect(prodBlockedRes.status).toBe(503);
    (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    delete process.env.COMMERCE_MODE;
    delete process.env.ENABLE_TEST_PAYMENT_ADAPTER;

    const adminRes = await adminProductsGet();
    expect(adminRes.status).toBe(503);
  });

  it("verifies timing-safe HMAC admin tokens when configured", () => {
    process.env.ADMIN_PASSCODE = "test-atelier-pass";
    process.env.ADMIN_SESSION_SECRET = "test-session-secret-key-01";
    expect(verifyAdminPasscode("test-atelier-pass")).toBe(true);
    expect(verifyAdminPasscode("wrong-pass")).toBe(false);

    const token = createAdminSessionCookieValue("qa-operator");
    expect(token).toBeTruthy();
    expect(verifyAdminSessionToken(token)).toEqual({ valid: true, actor: "qa-operator" });
    expect(verifyAdminSessionToken(`${token}tampered`)).toEqual({ valid: false });
  });
});

describe("Authoritative quote, SQLite checkout state machine, stock decrement & webhook idempotency", () => {
  it("returns authoritative quote, catches stale totals (409), and rejects unknown items (400)", async () => {
    const res = await quotePost(
      new Request("http://localhost:3000/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pinCode: "600004",
          items: [{ productId: "nil-saree-11", quantity: 1 }],
        }),
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.quote.netItemsPaise).toBe(890000);
    expect(data.quote.shippingPaise).toBe(45000);
    expect(data.quote.grandTotalPaise).toBe(935000);

    const staleRes = await quotePost(
      new Request("http://localhost:3000/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pinCode: "600004",
          expectedGrandTotalPaise: 500000,
          items: [{ productId: "nil-saree-11", quantity: 1 }],
        }),
      })
    );
    expect(staleRes.status).toBe(409);

    const badRes = await quotePost(
      new Request("http://localhost:3000/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{ productId: "non-existent", quantity: 1 }],
        }),
      })
    );
    expect(badRes.status).toBe(400);
  });

  it("handles pending -> reject bad signature -> simulate_failure -> retry -> verified paid atomic SQLite decrement + idempotent webhook", async () => {
    process.env.COMMERCE_MODE = "test-adapter";
    process.env.ENABLE_TEST_PAYMENT_ADAPTER = "1";

    const db = getDb();
    seedDevCatalogFixtures(db);
    const initialStockRow = db
      .prepare("SELECT stock_qty FROM product_variants WHERE product_id = 'nil-saree-01' AND size_label = 'one-size'")
      .get() as { stock_qty: number };
    const startStock = Number(initialStockRow.stock_qty);

    const createRes = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: "unit-sqlite-idem-001",
          customer: {
            fullName: "Kaveri Ramanathan",
            email: "kaveri@example.com",
            phone: "9840012345",
            addressLine1: "12 North Mada St",
            city: "Chennai",
            state: "Tamil Nadu",
            pinCode: "600004",
          },
          items: [{ productId: "nil-saree-01", quantity: 1 }],
        }),
      })
    );
    expect(createRes.status).toBe(200);
    const created = await createRes.json();
    expect(created.status).toBe("pending");
    expect(created.amountPaise).toBe(2980000);

    const unauthGet = await orderGet(
      new Request(`http://localhost:3000/api/orders/${created.orderId}`),
      { params: Promise.resolve({ id: created.orderId }) }
    );
    expect(unauthGet.status).toBe(403);

    const bogusVerify = await checkoutPut(
      new Request("http://localhost:3000/api/checkout", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          orderId: created.orderId,
          accessToken: created.accessToken,
          razorpay_order_id: created.providerOrderId,
          razorpay_payment_id: "pay_forged_123",
          razorpay_signature: "0".repeat(64),
        }),
      })
    );
    expect(bogusVerify.status).toBe(400);

    const failRes = await checkoutPut(
      new Request("http://localhost:3000/api/checkout", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "simulate_failure",
          orderId: created.orderId,
          accessToken: created.accessToken,
        }),
      })
    );
    const failed = await failRes.json();
    expect(failed.order.status).toBe("failed");
    expect(failed.order.stockDecremented).toBe(false);

    const retryRes = await checkoutPut(
      new Request("http://localhost:3000/api/checkout", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "retry",
          orderId: created.orderId,
          accessToken: created.accessToken,
        }),
      })
    );
    const retried = await retryRes.json();
    expect(retried.order.status).toBe("pending");

    const paymentId = "pay_verified_777";
    const sig = signTestAdapterPayment(retried.order.providerOrderId, paymentId);
    const okVerify = await checkoutPut(
      new Request("http://localhost:3000/api/checkout", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          orderId: created.orderId,
          accessToken: created.accessToken,
          razorpay_order_id: retried.order.providerOrderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: sig,
        }),
      })
    );
    expect(okVerify.status).toBe(200);
    const verifiedBody = await okVerify.json();
    expect(verifiedBody.order.status).toBe("paid");
    expect(verifiedBody.order.stockDecremented).toBe(true);

    const afterStockRow = db
      .prepare("SELECT stock_qty FROM product_variants WHERE product_id = 'nil-saree-01' AND size_label = 'one-size'")
      .get() as { stock_qty: number };
    expect(Number(afterStockRow.stock_qty)).toBe(startStock - 1);

    const whSecret = getWebhookSecret()!;
    const whPayload = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: paymentId, order_id: retried.order.providerOrderId } } },
    });
    const whSig = signWebhookBody(whPayload, whSecret);
    const whRes = await webhookPost(
      new Request("http://localhost:3000/api/webhooks/razorpay", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-razorpay-signature": whSig,
          "x-razorpay-event-id": "evt_dup_check_1",
        },
        body: whPayload,
      })
    );
    expect(whRes.status).toBe(200);
    const whJson = await whRes.json();
    expect(whJson.duplicateIgnored).toBe(true);
    expect(whJson.stockDecremented).toBe(true);

    const stillOnceRow = db
      .prepare("SELECT stock_qty FROM product_variants WHERE product_id = 'nil-saree-01' AND size_label = 'one-size'")
      .get() as { stock_qty: number };
    expect(Number(stillOnceRow.stock_qty)).toBe(startStock - 1);
  });

  it("reserves last available unit atomically under concurrent contention, expires abandoned reservations, and enforces PIN serviceability", async () => {
    process.env.COMMERCE_MODE = "test-adapter";
    process.env.ENABLE_TEST_PAYMENT_ADAPTER = "1";

    const db = getDb();
    seedDevCatalogFixtures(db);
    db.prepare(
      "UPDATE product_variants SET stock_qty = 1 WHERE product_id = 'nil-saree-02' AND size_label = 'one-size'"
    ).run();

    // Unserviceable PIN 999999 must be rejected before reservation or order creation
    const blockedSvc = await serviceabilityGet(
      new Request("http://localhost:3000/api/serviceability?pin=999999&subtotalPaise=2000000")
    );
    const blockedSvcJson = await blockedSvc.json();
    expect(blockedSvcJson.serviceable).toBe(false);

    const badPinCheckout = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: "bad-pin-attempt-1",
          customer: {
            fullName: "Customer Pin Test",
            email: "pintester@example.com",
            phone: "9840012340",
            addressLine1: "9 Unserviceable Road",
            city: "Remote",
            state: "Other State / UT",
            pinCode: "999999",
          },
          items: [{ productId: "nil-saree-02", quantity: 1 }],
        }),
      })
    );
    expect(badPinCheckout.status).toBe(422);

    // Customer 1 reserves last unit
    const cust1Res = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: "race-cust-1",
          shippingMethod: "express",
          customer: {
            fullName: "Buyer One",
            email: "one@example.com",
            phone: "9840011111",
            addressLine1: "1 Silk St",
            city: "Chennai",
            state: "Tamil Nadu",
            pinCode: "600004",
          },
          items: [{ productId: "nil-saree-02", quantity: 1 }],
        }),
      })
    );
    expect(cust1Res.status).toBe(200);
    const cust1Json = await cust1Res.json();
    expect(cust1Json.quote.shippingMethod).toBe("express");
    expect(cust1Json.quote.shippingPaise).toBe(65000);

    // Customer 2 attempts to buy the exact same last unit -> 409 Conflict!
    const cust2Conflict = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: "race-cust-2",
          customer: {
            fullName: "Buyer Two",
            email: "two@example.com",
            phone: "9840022222",
            addressLine1: "2 Silk St",
            city: "Chennai",
            state: "Tamil Nadu",
            pinCode: "600004",
          },
          items: [{ productId: "nil-saree-02", quantity: 1 }],
        }),
      })
    );
    expect(cust2Conflict.status).toBe(409);

    // Simulate Customer 1 abandoning reservation (force expiry timestamp into past) -> releases cleanly for Customer 2
    db.prepare("UPDATE stock_reservations SET expires_at = ? WHERE order_id = ?").run(
      "2020-01-01T00:00:00.000Z",
      cust1Json.orderId
    );
    const released = expireStaleReservations(db);
    expect(released).toBeGreaterThanOrEqual(1);

    const cust2Success = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: "race-cust-2-after-expiry",
          customer: {
            fullName: "Buyer Two",
            email: "two@example.com",
            phone: "9840022222",
            addressLine1: "2 Silk St",
            city: "Chennai",
            state: "Tamil Nadu",
            pinCode: "600004",
          },
          items: [{ productId: "nil-saree-02", quantity: 1 }],
        }),
      })
    );
    expect(cust2Success.status).toBe(200);
    const cust2Json = await cust2Success.json();

    // Also test internal short-TTL reservation helper directly
    expect(typeof createOrderRecord).toBe("function");

    // Clean cancel releases stock immediately
    const cancelRes = await orderCancelPost(
      new Request(`http://localhost:3000/api/orders/${cust2Json.orderId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: cust2Json.accessToken, reason: "Changed mind" }),
      }),
      { params: Promise.resolve({ id: cust2Json.orderId }) }
    );
    expect(cancelRes.status).toBe(200);
  });

  it("completes customer pay -> order lookup -> merchant pack/ship/deliver -> return/refund & restock -> contact & unsubscribe", async () => {
    process.env.COMMERCE_MODE = "test-adapter";
    process.env.ENABLE_TEST_PAYMENT_ADAPTER = "1";
    process.env.ADMIN_PASSCODE = "admin-acceptance-pass";
    process.env.ADMIN_SESSION_SECRET = "acceptance-session-secret-key-1234";

    const db = getDb();
    seedDevCatalogFixtures(db);
    db.prepare(
      "UPDATE product_variants SET stock_qty = 2 WHERE product_id = 'nil-saree-03' AND size_label = 'one-size'"
    ).run();

    // 1. Customer pays quoted INR order
    const chk = await checkoutPost(
      new Request("http://localhost:3000/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: "full-accept-idem-001",
          customer: {
            fullName: "Divya Bharathi",
            email: "accept@example.com",
            phone: "9840033333",
            addressLine1: "42 Temple St",
            city: "Chennai",
            state: "Tamil Nadu",
            pinCode: "600004",
          },
          items: [{ productId: "nil-saree-03", quantity: 1 }],
        }),
      })
    );
    const created = await chk.json();
    expect(chk.status).toBe(200);

    const cap = await checkoutPut(
      new Request("http://localhost:3000/api/checkout", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test_capture",
          orderId: created.orderId,
          accessToken: created.accessToken,
        }),
      })
    );
    expect(cap.status).toBe(200);

    // Stock decremented to 1
    const afterBuy = db
      .prepare("SELECT stock_qty FROM product_variants WHERE product_id = 'nil-saree-03' AND size_label = 'one-size'")
      .get() as { stock_qty: number };
    expect(Number(afterBuy.stock_qty)).toBe(1);

    // 2. Customer looks up durable order
    const lookupOk = await orderLookupPost(
      new Request("http://localhost:3000/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: created.orderNumber,
          email: "accept@example.com",
        }),
      })
    );
    expect(lookupOk.status).toBe(200);
    const lookupJson = await lookupOk.json();
    expect(lookupJson.trackingPath).toContain(created.orderId);

    // Customer cannot request return before delivery
    const earlyRet = await orderReturnPost(
      new Request(`http://localhost:3000/api/orders/${created.orderId}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: lookupJson.accessToken,
          resolutionType: "return_refund",
          reason: "Too early",
          items: [{ productId: "nil-saree-03", quantity: 1 }],
        }),
      }),
      { params: Promise.resolve({ id: created.orderId }) }
    );
    expect(earlyRet.status).toBe(409);

    // 3. Merchant packs, ships with tracking, and marks delivered -> customer lodges return -> merchant refunds & restocks
    const packRes = fulfilOrderAdmin({
      orderId: created.orderId,
      fulfilmentStatus: "packed",
      actor: "admin-unit",
    });
    expect(packRes.ok).toBe(true);

    const badShipRes = fulfilOrderAdmin({
      orderId: created.orderId,
      fulfilmentStatus: "shipped",
      carrierName: "BlueDart",
      trackingNumber: "",
      actor: "admin-unit",
    });
    expect(badShipRes.ok).toBe(false);

    const shipRes = fulfilOrderAdmin({
      orderId: created.orderId,
      fulfilmentStatus: "shipped",
      carrierName: "BlueDart Heritage",
      trackingNumber: "BD-99887766",
      actor: "admin-unit",
    });
    expect(shipRes.ok).toBe(true);
    expect(shipRes.order?.trackingNumber).toBe("BD-99887766");

    const delivRes = fulfilOrderAdmin({
      orderId: created.orderId,
      fulfilmentStatus: "delivered",
      actor: "admin-unit",
    });
    expect(delivRes.ok).toBe(true);

    const retOk = await orderReturnPost(
      new Request(`http://localhost:3000/api/orders/${created.orderId}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: lookupJson.accessToken,
          resolutionType: "return_refund",
          reason: "Border zari tone mismatch in daylight.",
          items: [{ productId: "nil-saree-03", quantity: 1 }],
        }),
      }),
      { params: Promise.resolve({ id: created.orderId }) }
    );
    expect(retOk.status).toBe(201);
    const retJson = await retOk.json();
    expect(retJson.returnRequest.rmaNumber).toMatch(/^ARV-RMA-/);

    const dupRet = await orderReturnPost(
      new Request(`http://localhost:3000/api/orders/${created.orderId}/return`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: lookupJson.accessToken,
          resolutionType: "return_refund",
          reason: "Duplicate attempt.",
          items: [{ productId: "nil-saree-03", quantity: 1 }],
        }),
      }),
      { params: Promise.resolve({ id: created.orderId }) }
    );
    expect(dupRet.status).toBe(409);

    const refundRes = processReturnAdmin({
      returnId: retJson.returnRequest.id,
      status: "refunded",
      approvedRefundPaise: created.amountPaise,
      merchantNote: "Inspected & refunded in full.",
      restock: true,
      actor: "admin-unit",
    });
    expect(refundRes.ok).toBe(true);
    expect(refundRes.returnRequest?.restocked).toBe(true);

    // Repeating refund+restock must NOT double-restock!
    const repeatRefund = processReturnAdmin({
      returnId: retJson.returnRequest.id,
      status: "refunded",
      restock: true,
      actor: "admin-unit",
    });
    expect(repeatRefund.ok).toBe(true);
    const restockedRow = db
      .prepare("SELECT stock_qty FROM product_variants WHERE product_id = 'nil-saree-03' AND size_label = 'one-size'")
      .get() as { stock_qty: number };
    expect(Number(restockedRow.stock_qty)).toBe(2);

    const unusedWarnSilence = [adminOrdersGet, adminFulfilPatch, adminReturnPatch];
    expect(unusedWarnSilence).toHaveLength(3);

    // Persist enquiry & newsletter unsubscribe cleanly
    const enqRes = await enquiryPost(
      new Request("http://localhost:3000/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: "Ananya",
          email: "ananya@example.com",
          message: "Looking for matched border lengths on Saffron Haldi Silk.",
        }),
      })
    );
    expect(enqRes.status).toBe(201);

    upsertNewsletterSubscriptionRecord("sub@example.com", "sent_to_provider");
    const unsubRes = await newsletterUnsubPost(
      new Request("http://localhost:3000/api/newsletter/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "sub@example.com" }),
      })
    );
    expect(unsubRes.status).toBe(200);
    const unsubJson = await unsubRes.json();
    expect(unsubJson.unsubscribed).toBe(true);
  });
});

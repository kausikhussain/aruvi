import { chromium } from "@playwright/test";
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const TEST_DB = path.join(process.cwd(), ".tmp", "db", "sandbox-acceptance.sqlite");
const PORT = 3003;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const ADMIN_PASS = "aruvi-sandbox-operator-pass";
const ADMIN_SECRET = "aruvi-sandbox-session-secret-32chars";

function findChrome() {
  const localAppData = process.env.LOCALAPPDATA || "";
  const pwDir = path.join(localAppData, "ms-playwright");
  if (!fs.existsSync(pwDir)) return undefined;
  const dirs = fs
    .readdirSync(pwDir)
    .filter((d) => d.startsWith("chromium-"))
    .sort()
    .reverse();
  for (const d of dirs) {
    const candidate = path.join(pwDir, d, "chrome-win64", "chrome.exe");
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

async function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

for (const suffix of ["", "-wal", "-shm"]) {
  if (fs.existsSync(TEST_DB + suffix)) fs.unlinkSync(TEST_DB + suffix);
}

// 1. Apply migrations cleanly and seed isolated sandbox service zones + product variant inventory
execSync("node scripts/db-seed.mjs", {
  stdio: "inherit",
  env: { ...process.env, ARUVI_DB_PATH: TEST_DB, NODE_ENV: "test" },
});

const sqlite = process.getBuiltinModule("node:sqlite");
{
  const db = new sqlite.DatabaseSync(TEST_DB);
  const now = new Date().toISOString();
  db.prepare(
    "INSERT OR IGNORE INTO categories (id, slug, name, sort_order) VALUES ('kanjivaram', 'kanjivaram', 'Kanjivaram', 0)"
  ).run();
  db.prepare(
    `INSERT OR IGNORE INTO products (
       id, slug, name, category_id, weave_label, description, color,
       price_paise, asset_rights_status, publication_status, is_demo_fixture, created_at, updated_at
     ) VALUES ('nil-saree-01', 'magenta-shot-silk', 'Magenta Shot Silk', 'kanjivaram',
       'Shot silk, magenta on violet', 'Sandbox fixture saree', 'Purple',
       2980000, 'generated-editorial', 'published', 1, ?, ?)`
  ).run(now, now);
  db.prepare(
    "INSERT OR IGNORE INTO product_variants (id, product_id, sku, size_label, stock_qty) VALUES ('nil-saree-01:36', 'nil-saree-01', 'nil-saree-01-36', '36', 2)"
  ).run();
  db.prepare(
    "INSERT OR REPLACE INTO service_zones (pin_prefix, region_name, serviceable, standard_fee_paise, express_fee_paise, eta_label, updated_at) VALUES ('60', 'Chennai & Tamil Nadu Metro', 1, 45000, 65000, '2–4 business days (sandbox zone)', ?)"
  ).run(now);
  db.prepare(
    "INSERT OR REPLACE INTO service_zones (pin_prefix, region_name, serviceable, standard_fee_paise, express_fee_paise, eta_label, updated_at) VALUES ('99', 'Blocked Unserviceable Zone', 0, 0, 0, 'Not serviceable', ?)"
  ).run(now);
  db.close();
}

const serverEnv = {
  ...process.env,
  NODE_ENV: "development",
  ARUVI_DB_PATH: TEST_DB,
  COMMERCE_MODE: "test-adapter",
  ENABLE_TEST_PAYMENT_ADAPTER: "1",
  ADMIN_PASSCODE: ADMIN_PASS,
  ADMIN_SESSION_SECRET: ADMIN_SECRET,
  NEXT_PUBLIC_DELIVERY_CONFIGURED: "1",
};

const server = spawn("npm.cmd", ["run", "dev", "--", "-H", "127.0.0.1", "-p", String(PORT)], {
  stdio: "ignore",
  shell: true,
  env: serverEnv,
});

try {
  await waitForServer(`${BASE_URL}/catalogue`, 60000);
  const browser = await chromium.launch({
    executablePath: findChrome(),
    args: ["--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader", "--no-sandbox"],
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    // 1. Customer inspects silk border, selects fitted blouse size, verifies PIN serviceability, pays quoted INR total
    await page.goto(`${BASE_URL}/sarees/magenta-shot-silk`, { waitUntil: "networkidle" });
    await page.getByTestId("saree-detail-closeup-toggle").click();
    await page.getByTestId("saree-detail-closeup-panel").waitFor({ state: "visible" });
    await page.getByTestId("saree-detail-blouse-select").selectOption("Fitted Blouse — Size 36");
    await page.getByTestId("saree-pin-input").fill("600004");
    await page.getByTestId("saree-pin-btn").click();
    const pinMsg = await page.getByTestId("saree-pin-result").textContent();
    assert(pinMsg && pinMsg.includes("Chennai"), `Expected Chennai service zone message, got: ${pinMsg}`);

    await page.getByTestId("saree-detail-add-btn").click();
    await page.goto(`${BASE_URL}/checkout`, { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    const totalText = await page.getByTestId("checkout-grand-total").textContent();
    assert(totalText === "₹29,800", `Expected ₹29,800 authoritative total, got ${totalText}`);

    await page.locator("#chk-name").fill("Sandhya Krishnan");
    await page.locator("#chk-phone").fill("9840077788");
    await page.locator("#chk-email").fill("sandhya@example.com");
    await page.locator("#chk-addr1").fill("14 Kapaleeshwarar North Mada");
    await page.locator("#chk-city").fill("Chennai");
    await page.locator("#chk-state").selectOption("Tamil Nadu");
    await page.getByTestId("checkout-pin-input").fill("600004");
    await page.waitForTimeout(400);

    await page.getByTestId("checkout-create-order-btn").click();
    await page.getByTestId("checkout-pay-success-btn").waitFor({ state: "visible" });
    await page.getByTestId("checkout-pay-success-btn").click();
    await page.getByTestId("checkout-paid-receipt").waitFor({ state: "visible" });

    // Confirm atomic inventory decrement from 2 -> 1 upon payment capture for size 36
    {
      const dbPaid = new sqlite.DatabaseSync(TEST_DB);
      const paidRow = dbPaid
        .prepare("SELECT stock_qty FROM product_variants WHERE id = 'nil-saree-01:36'")
        .get();
      assert(Number(paidRow.stock_qty) === 1, `Expected decremented stock_qty=1 after payment, got ${paidRow.stock_qty}`);
      dbPaid.close();
    }

    // Open durable customer Order Tracking view
    await page.getByTestId("checkout-track-order-link").click();
    await page.waitForURL(/\/orders\/.+\?token=/);
    await page.getByTestId("order-tracking-view").waitFor({ state: "visible" });
    const trackUrl = page.url();
    assert(
      (await page.getByTestId("tracked-payment-status").textContent())?.toLowerCase().includes("paid"),
      "Expected paid payment status"
    );

    // 2. Merchant logs into /admin -> packs -> ships with tracking -> marks delivered
    await page.goto(`${BASE_URL}/admin`, { waitUntil: "networkidle" });
    await page.getByTestId("admin-passcode-input").fill(ADMIN_PASS);
    await page.getByTestId("admin-signin-btn").click();
    await page.getByTestId("admin-dashboard").waitFor({ state: "visible" });

    await page.getByTestId("admin-pack-ARV-00001").click();
    await page.getByTestId("admin-status-message").waitFor({ state: "visible" });
    const trackingInput = page.getByLabel("Tracking number for ARV-00001");
    await trackingInput.fill("BD-ARUVI-901");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/admin/orders/") && r.request().method() === "PATCH" && r.ok()),
      page.getByTestId("admin-ship-ARV-00001").click(),
    ]);
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/admin/orders/") && r.request().method() === "PATCH" && r.ok()),
      page.getByTestId("admin-deliver-ARV-00001").click(),
    ]);

    // 3. Customer revisits /orders/[id] -> sees tracking & delivered -> lodges return request
    await page.goto(trackUrl, { waitUntil: "networkidle" });
    const carrierNum = await page.getByTestId("tracked-carrier-number").textContent();
    assert(carrierNum?.includes("BD-ARUVI-901"), `Expected tracking BD-ARUVI-901, got ${carrierNum}`);
    assert(
      (await page.getByTestId("tracked-fulfilment-status").textContent())?.toLowerCase().includes("delivered"),
      "Expected delivered fulfilment status"
    );

    await page.getByTestId("order-return-reason").fill("Zari border finish differs slightly under indoor lighting.");
    await page.getByTestId("order-return-submit-btn").click();
    await page.getByTestId("return-record-ARV-RMA-0001").waitFor({ state: "visible" });

    // 4. Merchant reviews ARV-RMA-0001 and issues Refund & Restock in /admin (wait for actual PATCH response)
    await page.goto(`${BASE_URL}/admin`, { waitUntil: "networkidle" });
    await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/admin/returns") && r.request().method() === "PATCH" && r.ok()
      ),
      page.getByTestId("admin-refund-return-ARV-RMA-0001").click(),
    ]);
    await page.getByTestId("admin-status-message").waitFor({ state: "visible" });

    // Verify SQLite inventory restored back from 1 -> 2 after restock!
    {
      const dbCheck = new sqlite.DatabaseSync(TEST_DB);
      const row = dbCheck
        .prepare("SELECT stock_qty FROM product_variants WHERE id = 'nil-saree-01:36'")
        .get();
      assert(Number(row.stock_qty) === 2, `Expected restocked stock_qty=2, got ${row.stock_qty}`);
      dbCheck.close();
    }

    // 5. Customer sees REFUNDED RMA status on durable order page
    await page.goto(trackUrl, { waitUntil: "networkidle" });
    const rmaText = await page.getByTestId("return-record-ARV-RMA-0001").textContent();
    assert(
      rmaText?.toLowerCase().includes("refunded") && rmaText.includes("₹29,800"),
      `Expected refunded ₹29,800 on RMA row, got: ${rmaText}`
    );

    console.log("SANDBOX ACCEPTANCE E2E PASSED: Silk -> Border Loupe -> Size 36 -> Quoted INR Payment -> Durable Order -> Admin Fulfilment (Pack/Ship/Deliver) -> Customer Return -> Admin Refund & Restock (SQLite stock_qty=2 verified).");
  } finally {
    await browser.close();
  }
} finally {
  server.kill("SIGTERM");
  try {
    process.kill(server.pid);
  } catch {
    // ignore
  }
}

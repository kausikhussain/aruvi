import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { requireAdminSession } from "@/lib/server/adminAuth";

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = getDb();
  const orders = db
    .prepare(
      `SELECT id, order_number, provider, status, fulfilment_status, carrier_name, tracking_number,
              shipped_at, delivered_at, stock_decremented,
              customer_name, customer_email, grand_total_paise, confirmation_email_status, created_at
       FROM orders
       ORDER BY created_at DESC
       LIMIT 100`
    )
    .all();

  const returns = db
    .prepare(
      `SELECT r.*, o.order_number, o.customer_name
       FROM return_requests r
       INNER JOIN orders o ON o.id = r.order_id
       ORDER BY r.created_at DESC
       LIMIT 100`
    )
    .all();

  const enquiries = db
    .prepare("SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 100")
    .all();

  const subscriptions = db
    .prepare("SELECT * FROM newsletter_subscriptions ORDER BY updated_at DESC LIMIT 100")
    .all();

  const serviceZones = db
    .prepare("SELECT * FROM service_zones ORDER BY pin_prefix ASC")
    .all();

  const auditLogs = db
    .prepare("SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT 100")
    .all();

  return NextResponse.json({
    orders,
    returns,
    enquiries,
    subscriptions,
    serviceZones,
    auditLogs,
  });
}

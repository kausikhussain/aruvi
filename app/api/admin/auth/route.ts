import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionCookieValue,
  isAdminConfigured,
  requireAdminSession,
  verifyAdminPasscode,
} from "@/lib/server/adminAuth";
import { getDb } from "@/lib/db/client";

const LoginSchema = z.object({
  passcode: z.string().min(1),
});

export async function GET() {
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { configured: false, authenticated: false },
      { status: 200 }
    );
  }
  const session = await requireAdminSession();
  return NextResponse.json({
    configured: true,
    authenticated: session.ok,
    actor: session.ok ? session.actor : undefined,
  });
}

export async function POST(req: Request) {
  if (!isAdminConfigured()) {
    return NextResponse.json(
      {
        error: "Admin credentials (ADMIN_PASSCODE, ADMIN_SESSION_SECRET) are not configured on the server.",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success || !verifyAdminPasscode(parsed.data.passcode)) {
    return NextResponse.json({ error: "Invalid passcode." }, { status: 401 });
  }

  const cookieVal = createAdminSessionCookieValue("atelier-admin");
  if (!cookieVal) {
    return NextResponse.json({ error: "Session initialization failed." }, { status: 500 });
  }

  const db = getDb();
  db.prepare(
    `INSERT INTO admin_audit_logs (actor, action, target_type, target_id, payload_json, created_at)
     VALUES ('atelier-admin', 'admin.login', 'session', 'admin', '{}', ?)`
  ).run(new Date().toISOString());

  const res = NextResponse.json({ ok: true, actor: "atelier-admin" });
  res.cookies.set(ADMIN_COOKIE_NAME, cookieVal, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_COOKIE_NAME);
  return res;
}

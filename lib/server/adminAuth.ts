import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "aruvi_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8;

export function isAdminConfigured(): boolean {
  return Boolean(
    process.env.ADMIN_PASSCODE?.trim() && process.env.ADMIN_SESSION_SECRET?.trim()
  );
}

function getSessionSecret(): string | null {
  return process.env.ADMIN_SESSION_SECRET?.trim() || null;
}

export function verifyAdminPasscode(input: string): boolean {
  const expected = process.env.ADMIN_PASSCODE?.trim();
  if (!expected || !input) return false;
  const a = crypto.createHash("sha256").update(input, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

export function createAdminSessionCookieValue(actor = "admin"): string | null {
  const secret = getSessionSecret();
  if (!secret) return null;
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ actor, exp }), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload, "utf8").digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(token: string | null | undefined): {
  valid: boolean;
  actor?: string;
} {
  const secret = getSessionSecret();
  if (!secret || !token) return { valid: false };
  const dot = token.indexOf(".");
  if (dot <= 0) return { valid: false };
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig) return { valid: false };

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload, "utf8")
    .digest("base64url");

  if (expectedSig.length !== sig.length) return { valid: false };
  if (!crypto.timingSafeEqual(Buffer.from(expectedSig, "utf8"), Buffer.from(sig, "utf8"))) {
    return { valid: false };
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      actor?: string;
      exp?: number;
    };
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return { valid: false };
    }
    return { valid: true, actor: decoded.actor || "admin" };
  } catch {
    return { valid: false };
  }
}

export async function requireAdminSession(): Promise<
  | { ok: true; actor: string }
  | { ok: false; status: 503 | 401; error: string }
> {
  if (!isAdminConfigured()) {
    return {
      ok: false,
      status: 503,
      error: "Admin credentials (ADMIN_PASSCODE, ADMIN_SESSION_SECRET) are not configured.",
    };
  }
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const verified = verifyAdminSessionToken(rawToken);
  if (!verified.valid) {
    return {
      ok: false,
      status: 401,
      error: "Authentication required.",
    };
  }
  return { ok: true, actor: verified.actor ?? "admin" };
}

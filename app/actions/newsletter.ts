"use server";

import { z } from "zod";

const NewsletterSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  honeypot: z.string().max(0).optional(),
});

// Simple per-process sliding window rate limiter
const recentSubmissions = new Map<string, number[]>();

export interface NewsletterActionState {
  status: "idle" | "unconfigured" | "sent" | "error";
  message: string;
}

export async function subscribeNewsletter(
  _prevState: NewsletterActionState,
  formData: FormData
): Promise<NewsletterActionState> {
  const rawEmail = String(formData.get("email") ?? "");
  const honeypot = String(formData.get("website") ?? "");

  if (honeypot.length > 0) {
    return {
      status: "error",
      message: "Submission rejected.",
    };
  }

  const parsed = NewsletterSchema.safeParse({ email: rawEmail, honeypot });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Please enter a valid email.",
    };
  }

  const key = parsed.data.email.toLowerCase();
  const now = Date.now();
  const history = (recentSubmissions.get(key) ?? []).filter((t) => now - t < 60_000);
  if (history.length >= 3) {
    return {
      status: "error",
      message: "Please wait a minute before trying again.",
    };
  }
  history.push(now);
  recentSubmissions.set(key, history);

  const providerUrl = process.env.NEWSLETTER_PROVIDER_URL;
  if (!providerUrl) {
    return {
      status: "unconfigured",
      message:
        "Newsletter delivery endpoint (NEWSLETTER_PROVIDER_URL) is not configured on this server. No email address was transmitted or stored.",
    };
  }

  try {
    const res = await fetch(providerUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: parsed.data.email }),
    });
    if (!res.ok) {
      return {
        status: "error",
        message: "The newsletter provider could not accept the request.",
      };
    }
    const { upsertNewsletterSubscriptionRecord } = await import("@/lib/server/ordersStore");
    const subRes = upsertNewsletterSubscriptionRecord(parsed.data.email, "sent_to_provider");
    return {
      status: "sent",
      message: subRes.alreadySubscribed
        ? "Already subscribed — preferences refreshed."
        : "Subscribed.",
    };
  } catch {
    return {
      status: "error",
      message: "Network error reaching newsletter service.",
    };
  }
}

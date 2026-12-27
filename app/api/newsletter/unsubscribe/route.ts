import { NextResponse } from "next/server";
import { z } from "zod";
import { unsubscribeNewsletterRecord } from "@/lib/server/ordersStore";

const UnsubscribeSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request JSON." }, { status: 400 });
  }

  const parsed = UnsubscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const changed = unsubscribeNewsletterRecord(parsed.data.email);
  return NextResponse.json({
    ok: true,
    unsubscribed: changed,
    message: changed
      ? "Email address unsubscribed cleanly."
      : "No active local subscription record matched that email.",
  });
}

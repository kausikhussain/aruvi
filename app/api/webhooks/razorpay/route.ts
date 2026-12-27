import { NextResponse } from "next/server";
import { handleRazorpayWebhook } from "@/lib/server/razorpayWebhook";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const sig = req.headers.get("x-razorpay-signature");
  const eventId = req.headers.get("x-razorpay-event-id");
  const res = await handleRazorpayWebhook(rawBody, sig, eventId);
  return NextResponse.json(res.body, { status: res.status });
}

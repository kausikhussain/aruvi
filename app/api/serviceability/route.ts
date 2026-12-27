import { NextResponse } from "next/server";
import { checkPinServiceability } from "@/lib/server/serviceability";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const pin = url.searchParams.get("pin") ?? "";
  const subtotal = Number(url.searchParams.get("subtotalPaise") ?? "0") || 0;
  const result = checkPinServiceability(pin, subtotal);
  return NextResponse.json(result, { status: result.validFormat ? 200 : 400 });
}

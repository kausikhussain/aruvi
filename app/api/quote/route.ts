import { NextResponse } from "next/server";
import { z } from "zod";
import { buildAuthoritativeQuote } from "@/lib/server/quoteEngine";
import {
  getLiveVariantAvailabilityMap,
  getReservedStockCounts,
} from "@/lib/server/ordersStore";

const QuoteRequestSchema = z.object({
  pinCode: z.string().trim().optional(),
  shippingMethod: z.enum(["standard", "express"]).optional(),
  expectedGrandTotalPaise: z.number().int().nonnegative().optional(),
  items: z
    .array(
      z.object({
        uid: z.string().optional(),
        productId: z.string().min(1),
        quantity: z.number().int().positive().max(20),
        size: z.string().optional(),
        sectionSource: z.string().optional(),
        bundleGroupId: z.string().optional(),
        bundleLabel: z.string().optional(),
        bundleRequiredCount: z.number().int().positive().optional(),
        expectedUnitPricePaise: z.number().int().nonnegative().optional(),
      })
    )
    .min(1)
    .max(100),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = QuoteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid quote payload.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const [reserved, liveAvail] = await Promise.all([
    getReservedStockCounts(),
    getLiveVariantAvailabilityMap(),
  ]);
  const result = buildAuthoritativeQuote(
    parsed.data.items,
    parsed.data.pinCode,
    parsed.data.expectedGrandTotalPaise,
    reserved,
    parsed.data.shippingMethod ?? "standard",
    liveAvail
  );

  if (!result.ok) {
    const isConflict = result.conflicts.some(
      (c) => c.reason === "stale_price" || c.reason === "insufficient_stock"
    );
    const isUnserviceable = result.conflicts.some((c) => c.reason === "unserviceable_pin");
    return NextResponse.json(
      { error: result.error, conflicts: result.conflicts },
      { status: isConflict ? 409 : isUnserviceable ? 422 : 400 }
    );
  }

  return NextResponse.json({ quote: result.quote }, { status: 200 });
}

import { BRAND } from "@/config/brand";
import { resolveAuthoritativeProduct } from "@/lib/catalogIndex";
import {
  computeBagTotals,
  computeLineTotalPaise,
  computeShippingPaise,
  repriceGroupedBundles,
} from "@/lib/pricing";
import {
  checkPinServiceability,
  type ShippingMethod,
} from "@/lib/server/serviceability";

export interface QuoteInputItem {
  readonly uid?: string;
  readonly productId: string;
  readonly quantity: number;
  readonly size?: string;
  readonly sectionSource?: string;
  readonly bundleGroupId?: string;
  readonly bundleLabel?: string;
  readonly bundleRequiredCount?: number;
  readonly expectedUnitPricePaise?: number;
}

export interface QuotedLineItem {
  readonly uid: string;
  readonly productId: string;
  readonly slug: string;
  readonly name: string;
  readonly sectionSource: string;
  readonly image: string;
  readonly unitPricePaise: number;
  readonly quantity: number;
  readonly size?: string;
  readonly discountPercent?: number;
  readonly discountPaise: number;
  readonly subtotalPaise: number;
  readonly lineTotalPaise: number;
  readonly bundleGroupId?: string;
  readonly bundleLabel?: string;
  readonly bundleRequiredCount?: number;
}

export interface QuoteConflict {
  readonly productId: string;
  readonly reason:
    | "unknown_product"
    | "insufficient_stock"
    | "invalid_size"
    | "stale_price"
    | "unserviceable_pin";
  readonly message: string;
  readonly availableStock?: number;
  readonly authoritativePricePaise?: number;
}

export interface AuthoritativeQuote {
  readonly items: readonly QuotedLineItem[];
  readonly subtotalPaise: number;
  readonly discountPaise: number;
  readonly netItemsPaise: number;
  readonly shippingPaise: number;
  readonly shippingMethod: ShippingMethod;
  readonly includedGstPaise: number;
  readonly grandTotalPaise: number;
  readonly brokenBundleLabels: readonly string[];
  readonly serviceRegionName?: string | null;
  readonly deliveryEtaLabel?: string | null;
  readonly currency: "INR";
}

export type QuoteBuildResult =
  | { ok: true; quote: AuthoritativeQuote }
  | { ok: false; error: string; conflicts: readonly QuoteConflict[] };

export function buildAuthoritativeQuote(
  rawItems: readonly QuoteInputItem[],
  pinCode?: string,
  expectedGrandTotalPaise?: number,
  reservedStockByProduct?: ReadonlyMap<string, number>,
  shippingMethod: ShippingMethod = "standard",
  liveVariantAvailability?: ReadonlyMap<string, number>
): QuoteBuildResult {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return {
      ok: false,
      error: "Bag is empty.",
      conflicts: [],
    };
  }

  const conflicts: QuoteConflict[] = [];
  const requestedQtyByVariant = new Map<string, number>();

  for (const raw of rawItems) {
    const resolved = resolveAuthoritativeProduct(raw.productId);
    if (!resolved) {
      conflicts.push({
        productId: raw.productId,
        reason: "unknown_product",
        message: `Product ${raw.productId} is no longer in the active showroom dataset.`,
      });
      continue;
    }

    const sizeKey = raw.size || "one-size";
    const variantKey = `${resolved.productId}:${sizeKey}`;
    const qty = Math.max(1, Math.floor(raw.quantity || 1));
    const accum = (requestedQtyByVariant.get(variantKey) ?? 0) + qty;
    requestedQtyByVariant.set(variantKey, accum);

    let availableStock: number;
    if (liveVariantAvailability && liveVariantAvailability.has(variantKey)) {
      availableStock = Math.max(0, liveVariantAvailability.get(variantKey) ?? 0);
    } else {
      const reserved = reservedStockByProduct?.get(resolved.productId) ?? 0;
      availableStock = Math.max(0, resolved.stockCount - reserved);
    }

    if (accum > availableStock) {
      conflicts.push({
        productId: resolved.productId,
        reason: "insufficient_stock",
        availableStock,
        message: `${resolved.name} has ${availableStock} unit${availableStock === 1 ? "" : "s"} remaining in inventory (requested ${accum}).`,
      });
    }

    if (resolved.allowedSizes && resolved.allowedSizes.length > 0) {
      if (!raw.size || !resolved.allowedSizes.includes(raw.size)) {
        conflicts.push({
          productId: resolved.productId,
          reason: "invalid_size",
          message: `${resolved.name} requires one of sizes ${resolved.allowedSizes.join(", ")}.`,
        });
      }
    }

    if (
      typeof raw.expectedUnitPricePaise === "number" &&
      raw.expectedUnitPricePaise !== resolved.pricePaise
    ) {
      conflicts.push({
        productId: resolved.productId,
        reason: "stale_price",
        authoritativePricePaise: resolved.pricePaise,
        message: `Price for ${resolved.name} changed since your session was opened.`,
      });
    }
  }

  if (conflicts.length > 0) {
    return {
      ok: false,
      error: conflicts[0]!.message,
      conflicts,
    };
  }

  const normalizedForPricing = rawItems.map((raw, idx) => {
    const resolved = resolveAuthoritativeProduct(raw.productId)!;
    return {
      uid: raw.uid || `${resolved.productId}-${idx}`,
      productId: resolved.productId,
      slug: resolved.slug,
      name: resolved.name,
      sectionSource: raw.sectionSource || "Catalogue",
      image: resolved.image,
      unitPricePaise: resolved.pricePaise,
      quantity: Math.max(1, Math.floor(raw.quantity || 1)),
      size: raw.size,
      bundleGroupId: raw.bundleGroupId,
      bundleLabel: raw.bundleLabel,
      bundleRequiredCount: raw.bundleRequiredCount,
      discountPercent:
        raw.bundleGroupId || resolved.productId.startsWith("loom-custom-")
          ? BRAND.commerce.bundleDiscountPercent
          : undefined,
    };
  });

  const { items: repriced, brokenBundleLabels } = repriceGroupedBundles(
    normalizedForPricing,
    BRAND.commerce.bundleDiscountPercent
  );

  const quotedItems: QuotedLineItem[] = repriced.map((item) => {
    const line = computeLineTotalPaise(item);
    return {
      uid: item.uid,
      productId: item.productId,
      slug: item.slug,
      name: item.name,
      sectionSource: item.sectionSource,
      image: item.image,
      unitPricePaise: item.unitPricePaise,
      quantity: item.quantity,
      size: item.size,
      discountPercent: item.discountPercent,
      discountPaise: line.discountPaise,
      subtotalPaise: line.subtotalPaise,
      lineTotalPaise: line.finalPaise,
      bundleGroupId: item.bundleGroupId,
      bundleLabel: item.bundleLabel,
      bundleRequiredCount: item.bundleRequiredCount,
    };
  });

  const bagTotals = computeBagTotals(repriced);
  let shippingPaise = computeShippingPaise(bagTotals.finalPaise, pinCode);
  let serviceRegionName: string | null = null;
  let deliveryEtaLabel: string | null = null;

  if (pinCode && pinCode.trim().length > 0) {
    const svc = checkPinServiceability(pinCode, bagTotals.finalPaise);
    if (svc.validFormat && !svc.serviceable) {
      return {
        ok: false,
        error: svc.message,
        conflicts: [
          {
            productId: quotedItems[0]!.productId,
            reason: "unserviceable_pin",
            message: svc.message,
          },
        ],
      };
    }
    if (svc.configured && svc.serviceable) {
      shippingPaise =
        shippingMethod === "express" ? svc.expressFeePaise : svc.standardFeePaise;
      serviceRegionName = svc.regionName;
      deliveryEtaLabel = svc.etaLabel;
    } else {
      shippingPaise = 0;
    }
  } else if (!BRAND.commerce.hasDeliveryEstimator) {
    shippingPaise = 0;
  }

  const grandTotalPaise = bagTotals.finalPaise + shippingPaise;
  const includedGstPaise = Math.round((bagTotals.finalPaise * 5) / 105);

  if (
    typeof expectedGrandTotalPaise === "number" &&
    expectedGrandTotalPaise !== grandTotalPaise
  ) {
    return {
      ok: false,
      error: "Bag total has changed on the server quote. Please review updated totals before paying.",
      conflicts: [
        {
          productId: quotedItems[0]!.productId,
          reason: "stale_price",
          authoritativePricePaise: grandTotalPaise,
          message: `Expected total ${expectedGrandTotalPaise}, current authoritative total ${grandTotalPaise}.`,
        },
      ],
    };
  }

  return {
    ok: true,
    quote: {
      items: quotedItems,
      subtotalPaise: bagTotals.subtotalPaise,
      discountPaise: bagTotals.discountPaise,
      netItemsPaise: bagTotals.finalPaise,
      shippingPaise,
      shippingMethod,
      includedGstPaise,
      grandTotalPaise,
      brokenBundleLabels,
      serviceRegionName,
      deliveryEtaLabel,
      currency: "INR",
    },
  };
}

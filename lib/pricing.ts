export interface DiscountResult {
  readonly subtotalPaise: number;
  readonly discountPaise: number;
  readonly finalPaise: number;
  readonly discountPercent: number;
}

export interface PricedLineItem {
  readonly uid?: string;
  readonly unitPricePaise: number;
  readonly quantity: number;
  readonly discountPercent?: number;
  readonly bundleGroupId?: string;
  readonly bundleLabel?: string;
  readonly bundleRequiredCount?: number;
}

const formatWhole = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const formatWithPaise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats an integer paise amount as Indian Rupees with en-IN grouping.
 */
export function formatINR(paise: number): string {
  const safePaise = Math.max(0, Math.round(paise));
  const rupees = safePaise / 100;
  return safePaise % 100 === 0 ? formatWhole.format(rupees) : formatWithPaise.format(rupees);
}

/**
 * Converts whole rupees to integer paise safely.
 */
export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/**
 * Computes integer-paise subtotal, discount, and final total for a bundle or item set.
 * Never uses floating-point rupee totals; all rounding occurs cleanly in integer paise.
 */
export function computeDiscount(
  unitPricesPaise: readonly number[],
  discountPercent: number
): DiscountResult {
  const clampedPercent = Math.max(0, Math.min(100, discountPercent));
  const subtotalPaise = unitPricesPaise.reduce(
    (sum, price) => sum + Math.max(0, Math.round(price)),
    0
  );
  const discountPaise = Math.round((subtotalPaise * clampedPercent) / 100);
  return {
    subtotalPaise,
    discountPaise,
    finalPaise: subtotalPaise - discountPaise,
    discountPercent: clampedPercent,
  };
}

/**
 * Computes the discounted line total in integer paise for a bag item.
 */
export function computeLineTotalPaise(item: PricedLineItem): DiscountResult {
  const qty = Math.max(1, Math.floor(item.quantity));
  const unit = Math.max(0, Math.round(item.unitPricePaise));
  const subtotalPaise = unit * qty;
  const pct = Math.max(0, Math.min(100, item.discountPercent ?? 0));
  const discountPaise = Math.round((subtotalPaise * pct) / 100);
  return {
    subtotalPaise,
    discountPaise,
    finalPaise: subtotalPaise - discountPaise,
    discountPercent: pct,
  };
}

/**
 * Re-evaluates all grouped bundles in a bag: a bundle discount applies ONLY when all
 * required items of a group are present in the bag. Removing any required item
 * removes the discount across the remaining group members and reports what changed.
 */
export function repriceGroupedBundles<T extends PricedLineItem>(
  items: readonly T[],
  bundleDiscountPercent = 10
): { items: T[]; brokenBundleLabels: string[] } {
  const groupCounts = new Map<string, number>();
  const prevDiscountedGroups = new Map<string, string>();

  for (const item of items) {
    if (!item.bundleGroupId) continue;
    groupCounts.set(item.bundleGroupId, (groupCounts.get(item.bundleGroupId) ?? 0) + 1);
    if ((item.discountPercent ?? 0) > 0 && item.bundleLabel) {
      prevDiscountedGroups.set(item.bundleGroupId, item.bundleLabel);
    }
  }

  const brokenSet = new Set<string>();
  const repriced = items.map((item) => {
    if (item.bundleGroupId && item.bundleRequiredCount && item.bundleRequiredCount > 1) {
      const count = groupCounts.get(item.bundleGroupId) ?? 0;
      const eligible = count >= item.bundleRequiredCount;
      if (!eligible && prevDiscountedGroups.has(item.bundleGroupId)) {
        brokenSet.add(prevDiscountedGroups.get(item.bundleGroupId)!);
      }
      return {
        ...item,
        discountPercent: eligible ? bundleDiscountPercent : undefined,
      };
    }

    // Legacy single-line Loom custom weave still receives its bundle percentage
    if (!item.bundleGroupId && (item.discountPercent ?? 0) > 0) {
      return {
        ...item,
        discountPercent: bundleDiscountPercent,
      };
    }

    return {
      ...item,
      discountPercent: undefined,
    };
  });

  return {
    items: repriced,
    brokenBundleLabels: Array.from(brokenSet),
  };
}

/**
 * Aggregates bag subtotal, bundle savings, and final total across all bag items.
 */
export function computeBagTotals(items: readonly PricedLineItem[]): DiscountResult {
  let subtotalPaise = 0;
  let discountPaise = 0;
  let finalPaise = 0;

  for (const item of items) {
    const line = computeLineTotalPaise(item);
    subtotalPaise += line.subtotalPaise;
    discountPaise += line.discountPaise;
    finalPaise += line.finalPaise;
  }

  const effectivePercent =
    subtotalPaise > 0 ? Math.round((discountPaise * 100) / subtotalPaise) : 0;

  return {
    subtotalPaise,
    discountPaise,
    finalPaise,
    discountPercent: effectivePercent,
  };
}

/**
 * Computes shipping in integer paise by PIN code and subtotal:
 * Free pan-India insured couture courier above ₹15,000, else flat ₹450.
 */
export function computeShippingPaise(subtotalAfterDiscountPaise: number, pinCode?: string): number {
  if (subtotalAfterDiscountPaise <= 0) return 0;
  if (pinCode && !/^\d{6}$/.test(pinCode.trim())) return 0;
  return subtotalAfterDiscountPaise >= 1_500_000 ? 0 : 45_000;
}

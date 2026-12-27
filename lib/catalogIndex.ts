import type { SilkMaterial } from "@/content/schemas";
import { BRAND } from "@/config/brand";
import { CATALOGUE_SAREES, getSareeBySlug } from "@/content/catalogue";
import { FULL_LOOKS } from "@/content/fullLook";
import { LOOM_SILKS } from "@/content/loom";
import { RAIL_PIECES } from "@/content/rail";
import type { BagItem, WishlistItem } from "@/store/atelierStore";

export interface ResolvedCatalogProduct {
  readonly productId: string;
  readonly name: string;
  readonly pricePaise: number;
  readonly slug: string;
  readonly image: string;
  readonly stockCount: number;
  readonly allowedSizes?: readonly string[];
  readonly optionalSizes?: readonly string[];
  readonly customWeave?: {
    readonly borderName: string;
    readonly bodyName: string;
    readonly palluName: string;
  };
}

const OPTIONAL_BLOUSE_SIZES = ["34", "36", "38", "40", "42"] as const;
const PRODUCT_MAP = new Map<string, ResolvedCatalogProduct>();

for (const saree of CATALOGUE_SAREES) {
  PRODUCT_MAP.set(saree.id, {
    productId: saree.id,
    name: saree.name,
    pricePaise: saree.pricePaise,
    slug: saree.slug,
    image: saree.image,
    stockCount: saree.stockCount ?? 3,
    optionalSizes: OPTIONAL_BLOUSE_SIZES,
  });
}

for (const piece of RAIL_PIECES) {
  const existing = PRODUCT_MAP.get(piece.productId);
  PRODUCT_MAP.set(piece.productId, {
    productId: piece.productId,
    name: piece.name,
    pricePaise: existing ? existing.pricePaise : piece.pricePaise,
    slug: piece.slug,
    image: piece.frontImage,
    stockCount: existing ? existing.stockCount : 3,
    allowedSizes: piece.hasSizes ? piece.sizes : undefined,
    optionalSizes: existing?.optionalSizes ?? (!piece.hasSizes && piece.kindLabel.includes("Saree") ? OPTIONAL_BLOUSE_SIZES : undefined),
  });
}

for (const silk of LOOM_SILKS) {
  const entry: ResolvedCatalogProduct = {
    productId: silk.productId,
    name: silk.name,
    pricePaise: silk.pricePaise,
    slug: silk.slug,
    image: "/media/sarees/saree-01.webp",
    stockCount: 4,
  };
  PRODUCT_MAP.set(silk.id, entry);
  if (!PRODUCT_MAP.has(silk.productId)) {
    PRODUCT_MAP.set(silk.productId, entry);
  }
}

for (const look of FULL_LOOKS) {
  for (const piece of look.pieces) {
    PRODUCT_MAP.set(piece.id, {
      productId: piece.id,
      name: piece.name,
      pricePaise: piece.pricePaise,
      slug: look.id,
      image: piece.image,
      stockCount: 4,
      allowedSizes: piece.kind === "blouse" ? ["34", "36", "38", "40", "42"] : undefined,
    });
  }
}

const LOOM_SILK_MAP = new Map(LOOM_SILKS.map((s) => [s.id, s]));
const LOOM_CUSTOM_RE = /^loom-custom-(loom-\d{2})-(loom-\d{2})-(loom-\d{2})$/;

/**
 * Resolves any catalog, rail, look, or custom-loom product ID against canonical datasets.
 * Prevents tampered localStorage or checkout payloads from overriding unit prices or names.
 */
export function resolveAuthoritativeProduct(productId: string): ResolvedCatalogProduct | null {
  const direct = PRODUCT_MAP.get(productId);
  if (direct) return direct;

  const loomMatch = LOOM_CUSTOM_RE.exec(productId);
  if (loomMatch) {
    const border = LOOM_SILK_MAP.get(loomMatch[1]!);
    const body = LOOM_SILK_MAP.get(loomMatch[2]!);
    const pallu = LOOM_SILK_MAP.get(loomMatch[3]!);
    if (!border || !body || !pallu) return null;
    return {
      productId,
      name: "Custom Three-Silk Saree",
      pricePaise: border.pricePaise + body.pricePaise + pallu.pricePaise,
      slug: body.slug,
      image: "/media/sarees/saree-01.webp",
      stockCount: 3,
      customWeave: {
        borderName: border.name,
        bodyName: body.name,
        palluName: pallu.name,
      },
    };
  }

  return null;
}

/**
 * Normalizes a bag item against canonical catalog pricing, stock ceiling, and bundle eligibility.
 */
export function sanitizeBagItem(raw: BagItem): BagItem | null {
  const resolved = resolveAuthoritativeProduct(raw.productId);
  if (!resolved) return null;

  const maxStock = Math.max(1, resolved.stockCount);
  const quantity = Math.max(1, Math.min(maxStock, Math.floor(raw.quantity || 1)));
  const validSize =
    raw.size &&
    (resolved.allowedSizes?.includes(raw.size) || resolved.optionalSizes?.includes(raw.size))
      ? raw.size
      : undefined;

  const isLegacySingleLoom =
    raw.sectionSource === "The Loom" && LOOM_CUSTOM_RE.test(raw.productId) && !raw.bundleGroupId;
  const hasGroupedMeta = Boolean(raw.bundleGroupId && raw.bundleRequiredCount);

  return {
    uid: raw.uid,
    productId: raw.productId,
    slug: resolved.slug,
    name: resolved.name,
    subtitle: raw.subtitle,
    sectionSource: raw.sectionSource,
    image: raw.image && raw.image.startsWith("/") ? raw.image : resolved.image,
    unitPricePaise: resolved.pricePaise,
    quantity,
    size: validSize,
    discountPercent:
      hasGroupedMeta || isLegacySingleLoom ? BRAND.commerce.bundleDiscountPercent : undefined,
    bundleGroupId: raw.bundleGroupId,
    bundleLabel: raw.bundleLabel,
    bundleRequiredCount: raw.bundleRequiredCount,
    customWeave: resolved.customWeave ?? raw.customWeave,
    bundleItems: raw.bundleItems,
  };
}

/**
 * Normalizes a wishlist item against canonical catalog records.
 */
export function sanitizeWishlistItem(raw: WishlistItem): WishlistItem | null {
  const resolved = resolveAuthoritativeProduct(raw.productId);
  if (!resolved) return null;

  return {
    productId: raw.productId,
    slug: resolved.slug,
    name: resolved.name,
    category: raw.category,
    pricePaise: resolved.pricePaise,
    image: raw.image && raw.image.startsWith("/") ? raw.image : resolved.image,
  };
}

export interface UnifiedCatalogEntry {
  readonly id: string;
  readonly productId: string;
  readonly slug: string;
  readonly name: string;
  readonly subtitle: string;
  readonly description: string;
  readonly category: string;
  readonly color: string;
  readonly kind: "saree" | "half-saree" | "blouse";
  readonly pricePaise: number;
  readonly image: string;
  readonly cardBaseHex?: string;
  readonly material?: SilkMaterial;
  readonly weaveNote?: string;
  readonly stockCount: number;
  readonly hasSizes: boolean;
  readonly sizes?: readonly string[];
  readonly href: string;
  readonly detailRoute: string;
}

export type SearchableCatalogEntry = UnifiedCatalogEntry;

const RAIL_COLOR_BY_ID: Record<string, string> = {
  "nil-rail-01": "Pink",
  "nil-rail-04": "Red",
  "nil-rail-07": "Green",
  "nil-rail-08": "Blue",
  "nil-rail-09": "Pink",
  "nil-rail-26": "Green",
  "nil-rail-27": "Other",
  "nil-rail-28": "Red",
  "nil-rail-29": "Pink",
};

export function getAllSearchableCatalogItems(): UnifiedCatalogEntry[] {
  const entries: UnifiedCatalogEntry[] = CATALOGUE_SAREES.map((s) => ({
    id: s.id,
    productId: s.id,
    slug: s.slug,
    name: s.name,
    subtitle: s.weaveLabel,
    description: s.description,
    category: s.category,
    color: s.color,
    kind: "saree",
    pricePaise: s.pricePaise,
    image: s.image,
    cardBaseHex: s.cardBaseHex,
    material: s.material,
    weaveNote: s.weaveLabel,
    stockCount: s.stockCount ?? 3,
    hasSizes: false,
    href: `/sarees/${s.slug}`,
    detailRoute: `/sarees/${s.slug}`,
  }));

  for (const r of RAIL_PIECES) {
    if (!entries.some((e) => e.id === r.productId)) {
      const isHalfSaree = r.categories.includes("Half Sarees");
      const isBlouse =
        r.categories.includes("Full-Sleeve Blouses") ||
        r.categories.includes("Half-Sleeve Blouses") ||
        r.hasSizes;
      const route = getSareeBySlug(r.slug) ? `/sarees/${r.slug}` : `/pieces/${r.slug}`;
      entries.push({
        id: r.productId,
        productId: r.productId,
        slug: r.slug,
        name: r.name,
        subtitle: r.kindLabel,
        description: `${r.kindLabel} · ${r.demoAvailabilityNote}`,
        category: r.categories.find((c) => c !== "All pieces") ?? "The Rack",
        color: RAIL_COLOR_BY_ID[r.productId] ?? "Multi",
        kind: isHalfSaree ? "half-saree" : isBlouse ? "blouse" : "saree",
        pricePaise: r.pricePaise,
        image: r.frontImage,
        material: r.material,
        weaveNote: r.kindLabel,
        stockCount: 3,
        hasSizes: r.hasSizes,
        sizes: r.sizes,
        href: route,
        detailRoute: route,
      });
    }
  }

  return entries;
}

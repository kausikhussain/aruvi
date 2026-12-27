import type { HeroSilk } from "./schemas";
import { CATALOGUE_SAREES } from "./catalogue";

/**
 * Exact 8-swatch hero sequence matching reference 01-hero.jpg & 15-phone-first.jpg:
 * 0 Wine, 1 Magenta Shot Silk (DEFAULT ACTIVE!), 2 Saffron Orange, 3 Peacock Teal,
 * 4 Pink, 5 Royal Blue, 6 Mustard Gold, 7 Ivory.
 */
const HERO_IDS = [
  "nil-saree-02",
  "nil-saree-01",
  "nil-saree-03",
  "nil-saree-04",
  "nil-saree-05",
  "nil-saree-20",
  "nil-saree-07",
  "nil-saree-08",
] as const;

const SWATCH_META: Record<
  (typeof HERO_IDS)[number],
  {
    weaveLine: string;
    swatchPrimary: string;
    swatchSecondary: string;
    swatchAccent: string;
    modelImage: string;
    linkedLookIndex: number;
    linkedRailPieceId: string;
    linkedRailCategory: string;
  }
> = {
  "nil-saree-02": {
    weaveLine: "Kumkum wine, temple zari border",
    swatchPrimary: "#730f1e",
    swatchSecondary: "#3d060f",
    swatchAccent: "#eab95a",
    modelImage: "/media/hero/hero-01.webp",
    linkedLookIndex: 6,
    linkedRailPieceId: "nil-rail-01",
    linkedRailCategory: "Silk Sarees",
  },
  "nil-saree-01": {
    weaveLine: "Shot silk, magenta on violet",
    swatchPrimary: "#9c135d",
    swatchSecondary: "#4b1f8c",
    swatchAccent: "#e4b95c",
    modelImage: "/media/hero/hero-02.webp",
    linkedLookIndex: 3,
    linkedRailPieceId: "nil-rail-04",
    linkedRailCategory: "Silk Sarees",
  },
  "nil-saree-03": {
    weaveLine: "Saffron warp on warm ochre",
    swatchPrimary: "#dc7e18",
    swatchSecondary: "#a84a0e",
    swatchAccent: "#f2cd72",
    modelImage: "/media/hero/hero-03.webp",
    linkedLookIndex: 2,
    linkedRailPieceId: "nil-rail-06",
    linkedRailCategory: "Silk Sarees",
  },
  "nil-saree-04": {
    weaveLine: "Peacock teal, fish pallu",
    swatchPrimary: "#0d7f81",
    swatchSecondary: "#094756",
    swatchAccent: "#e4b75c",
    modelImage: "/media/hero/hero-04.webp",
    linkedLookIndex: 3,
    linkedRailPieceId: "nil-rail-08",
    linkedRailCategory: "Silk Sarees",
  },
  "nil-saree-05": {
    weaveLine: "Lotus rose with floral brocade",
    swatchPrimary: "#cc2268",
    swatchSecondary: "#7d1344",
    swatchAccent: "#1f6e36",
    modelImage: "/media/hero/hero-05.webp",
    linkedLookIndex: 1,
    linkedRailPieceId: "nil-rail-09",
    linkedRailCategory: "Silk Sarees",
  },
  "nil-saree-20": {
    weaveLine: "Royal sapphire, silver-core zari",
    swatchPrimary: "#1a3c9e",
    swatchSecondary: "#101a4d",
    swatchAccent: "#e3b759",
    modelImage: "/media/hero/hero-06.webp",
    linkedLookIndex: 0,
    linkedRailPieceId: "nil-rail-02",
    linkedRailCategory: "Silk Sarees",
  },
  "nil-saree-07": {
    weaveLine: "Mustard tissue with antique gold",
    swatchPrimary: "#c9952f",
    swatchSecondary: "#825912",
    swatchAccent: "#f6da8b",
    modelImage: "/media/hero/hero-07.webp",
    linkedLookIndex: 5,
    linkedRailPieceId: "nil-rail-06",
    linkedRailCategory: "Silk Sarees",
  },
  "nil-saree-08": {
    weaveLine: "Warm ivory, emerald selvedge",
    swatchPrimary: "#efe4cc",
    swatchSecondary: "#c8b38f",
    swatchAccent: "#1e4b30",
    modelImage: "/media/hero/hero-08.webp",
    linkedLookIndex: 7,
    linkedRailPieceId: "nil-rail-03",
    linkedRailCategory: "Silk Sarees",
  },
};

export const HERO_SILKS: readonly HeroSilk[] = HERO_IDS.map((id, idx) => {
  const product = CATALOGUE_SAREES.find((s) => s.id === id)!;
  const meta = SWATCH_META[id];
  return {
    id: `hero-silk-0${idx + 1}`,
    productId: product.id,
    slug: product.slug,
    name: product.name,
    weaveLine: meta.weaveLine,
    description: product.description,
    pricePaise: product.pricePaise,
    swatchPrimary: meta.swatchPrimary,
    swatchSecondary: meta.swatchSecondary,
    swatchAccent: meta.swatchAccent,
    modelImage: meta.modelImage,
    linkedLookIndex: meta.linkedLookIndex,
    linkedRailPieceId: meta.linkedRailPieceId,
    linkedRailCategory: meta.linkedRailCategory,
    material: product.material,
  };
});

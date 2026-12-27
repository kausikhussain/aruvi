import type { BridalLook } from "./schemas";
import { CATALOGUE_SAREES } from "./catalogue";

const BRIDAL_SEEDS = [
  {
    productId: "nil-saree-28",
    subtitle: "Bridal Kanjivaram · Lotus border",
    glowHex: "#f39d42",
  },
  {
    productId: "nil-saree-02",
    subtitle: "Temple silk · Crimson weft",
    glowHex: "#f0a94f",
  },
  {
    productId: "nil-saree-23",
    subtitle: "Gold brocade · Kumkum edge",
    glowHex: "#ffd26b",
  },
  {
    productId: "nil-saree-16",
    subtitle: "Kanjivaram · Temple border",
    glowHex: "#ffae47",
  },
  {
    productId: "nil-saree-14",
    subtitle: "Kanjivaram · Forest weave",
    glowHex: "#ebb34f",
  },
  {
    productId: "nil-saree-20",
    subtitle: "Kanjivaram · Gold lattice border",
    glowHex: "#f2be6b",
  },
  {
    productId: "nil-saree-08",
    subtitle: "Soft silk · Emerald selvedge",
    glowHex: "#f7cd76",
  },
] as const;

export const BRIDAL_LOOKS: readonly BridalLook[] = BRIDAL_SEEDS.map((seed, idx) => {
  const num = String(idx + 1).padStart(2, "0");
  const product = CATALOGUE_SAREES.find((s) => s.id === seed.productId)!;
  return {
    id: `bridal-${num}`,
    lampIndex: idx,
    productId: product.id,
    slug: product.slug,
    name: product.name,
    subtitle: seed.subtitle,
    pricePaise: product.pricePaise,
    brideImage: `/media/bridal/bride-${num}.webp`,
    glowHex: seed.glowHex,
    material: product.material,
  };
});

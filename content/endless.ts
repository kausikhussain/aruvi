import type { EndlessPanel } from "./schemas";
import { CATALOGUE_SAREES } from "./catalogue";

const ENDLESS_SEEDS: readonly {
  productId: string;
  fabricLabel: string;
  line: string;
  portraitImage: string;
  panelTintHex: string;
}[] = [
  {
    productId: "nil-saree-13",
    fabricLabel: "Georgette silk",
    line: "Plain wine drape, pallu caught mid-swirl.",
    portraitImage: "/media/endless/panel-01.webp",
    panelTintHex: "#8d1431",
  },
  {
    productId: "nil-saree-23",
    fabricLabel: "Bridal gold weave",
    line: "Warm candlelit gold across ceremonial pleats.",
    portraitImage: "/media/endless/panel-02.webp",
    panelTintHex: "#b67e1c",
  },
  {
    productId: "nil-saree-22",
    fabricLabel: "Banarasi katan",
    line: "Sindoor crimson caught against deep velvet shadow.",
    portraitImage: "/media/endless/panel-03.webp",
    panelTintHex: "#9b1725",
  },
  {
    productId: "nil-saree-01",
    fabricLabel: "Two-thread shot silk",
    line: "Magenta and violet threads meeting along the crest.",
    portraitImage: "/media/endless/panel-04.webp",
    panelTintHex: "#7e1664",
  },
  {
    productId: "nil-saree-04",
    fabricLabel: "Kanjivaram silk",
    line: "Lagoon teal bordered by sculpted fish motifs.",
    portraitImage: "/media/endless/panel-05.webp",
    panelTintHex: "#0f686e",
  },
  {
    productId: "nil-saree-15",
    fabricLabel: "Paithani tapestry",
    line: "Deep mulberry woven with ceremonial peacock plumes.",
    portraitImage: "/media/endless/panel-06.webp",
    panelTintHex: "#552072",
  },
  {
    productId: "nil-saree-14",
    fabricLabel: "Kanjivaram silk",
    line: "Forest emerald lit by sparse antique zari dots.",
    portraitImage: "/media/endless/panel-07.webp",
    panelTintHex: "#15573c",
  },
  {
    productId: "nil-saree-02",
    fabricLabel: "Temple check silk",
    line: "Deep vermilion silk framed by dense gold-tone temple spires.",
    portraitImage: "/media/endless/panel-08.webp",
    panelTintHex: "#8d1424",
  },
  {
    productId: "nil-saree-20",
    fabricLabel: "Royal lattice silk",
    line: "Midnight sapphire framed in temple checks.",
    portraitImage: "/media/endless/panel-09.webp",
    panelTintHex: "#193684",
  },
  {
    productId: "nil-saree-08",
    fabricLabel: "Soft woven silk",
    line: "Warm ivory silk bordered by delicate emerald selvedge.",
    portraitImage: "/media/endless/panel-10.webp",
    panelTintHex: "#9b7a38",
  },
];

export const ENDLESS_PANELS: readonly EndlessPanel[] = ENDLESS_SEEDS.map((seed, idx) => {
  const product = CATALOGUE_SAREES.find((s) => s.id === seed.productId)!;
  return {
    id: `endless-${String(idx + 1).padStart(2, "0")}`,
    productId: product.id,
    slug: product.slug,
    fabricLabel: seed.fabricLabel,
    name: product.name,
    line: seed.line,
    pricePaise: product.pricePaise,
    portraitImage: seed.portraitImage,
    panelTintHex: seed.panelTintHex,
  };
});

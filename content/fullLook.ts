import type { FullLook } from "./schemas";
import { rupeesToPaise } from "@/lib/pricing";

interface LookSeed {
  id: string;
  name: string;
  subtitle: string;
  modelSharpImage: string;
  modelSoftImage: string;
  accentHex: string;
  saree: { id: string; name: string; rupees: number; image: string };
  blouse: { name: string; rupees: number; image: string };
  choker: { name: string; rupees: number; image: string };
  earrings: { name: string; rupees: number; image: string };
  bangles: { name: string; rupees: number; image: string };
  belt: { name: string; rupees: number; image: string };
  anchors?: {
    saree: { x: number; y: number; zoom: number; cropLimit?: number };
    blouse: { x: number; y: number; zoom: number; cropLimit?: number };
    choker: { x: number; y: number; zoom: number; cropLimit?: number };
    earrings: { x: number; y: number; zoom: number; cropLimit?: number };
    bangles: { x: number; y: number; zoom: number; cropLimit?: number };
    belt: { x: number; y: number; zoom: number; cropLimit?: number };
  };
}

const DEFAULT_ANCHORS = {
  saree: { x: 0.5, y: 0.64, zoom: 1.48, cropLimit: 0.42 },
  blouse: { x: 0.5, y: 0.25, zoom: 1.92, cropLimit: 0.36 },
  choker: { x: 0.5, y: 0.165, zoom: 2.25, cropLimit: 0.34 },
  earrings: { x: 0.49, y: 0.125, zoom: 2.35, cropLimit: 0.32 },
  bangles: { x: 0.42, y: 0.43, zoom: 2.05, cropLimit: 0.36 },
  belt: { x: 0.48, y: 0.4, zoom: 2.0, cropLimit: 0.38 },
};

const LOOK_SEEDS: readonly LookSeed[] = [
  {
    id: "look-01",
    name: "Indigo Dawn",
    subtitle: "Royal cobalt silk with temple gold",
    modelSharpImage: "/media/looks/look-01-sharp.webp",
    modelSoftImage: "/media/looks/look-01-soft.webp",
    accentHex: "#1f47b8",
    saree: { id: "nil-saree-20", name: "Neela Sapphire Kanjivaram", rupees: 31200, image: "/media/pieces/look-01-saree.webp" },
    blouse: { name: "Rani Silk Elbow Blouse", rupees: 4200, image: "/media/pieces/look-01-blouse.webp" },
    choker: { name: "Kemp & Pearl Collar", rupees: 9400, image: "/media/pieces/look-01-choker.webp" },
    earrings: { name: "Temple Bell Jhumkas", rupees: 5100, image: "/media/pieces/look-01-earrings.webp" },
    bangles: { name: "Cobalt & Gold Bangle Stack", rupees: 3600, image: "/media/pieces/look-01-bangles.webp" },
    belt: { name: "Lakshmi Coin Ottiyanam", rupees: 11500, image: "/media/pieces/look-01-belt.webp" },
    anchors: {
      saree: { x: 0.48, y: 0.66, zoom: 1.48 },
      blouse: { x: 0.37, y: 0.25, zoom: 1.92 },
      choker: { x: 0.385, y: 0.185, zoom: 2.08 },
      earrings: { x: 0.385, y: 0.128, zoom: 2.15 },
      bangles: { x: 0.68, y: 0.43, zoom: 2.05 },
      belt: { x: 0.37, y: 0.375, zoom: 2.05 },
    },
  },
  {
    id: "look-02",
    name: "Rani Courtyard",
    subtitle: "Luminous rose silk paired with cobalt",
    modelSharpImage: "/media/looks/look-02-sharp.webp",
    modelSoftImage: "/media/looks/look-02-soft.webp",
    accentHex: "#cc2268",
    saree: { id: "nil-saree-05", name: "Kamala Rose Brocade", rupees: 31900, image: "/media/pieces/look-02-saree.webp" },
    blouse: { name: "Midnight Velvet Silk Blouse", rupees: 4600, image: "/media/pieces/look-02-blouse.webp" },
    choker: { name: "Ruby & Mango-Mala Choker", rupees: 9800, image: "/media/pieces/look-02-choker.webp" },
    earrings: { name: "Lotus Stud Jhumka Pair", rupees: 5200, image: "/media/pieces/look-02-earrings.webp" },
    bangles: { name: "Rose Glass & Gold Stack", rupees: 3400, image: "/media/pieces/look-02-bangles.webp" },
    belt: { name: "Filigree Waist Chain", rupees: 10100, image: "/media/pieces/look-02-belt.webp" },
    anchors: {
      saree: { x: 0.48, y: 0.65, zoom: 1.48 },
      blouse: { x: 0.39, y: 0.255, zoom: 1.92 },
      choker: { x: 0.41, y: 0.19, zoom: 2.08 },
      earrings: { x: 0.385, y: 0.125, zoom: 2.15 },
      bangles: { x: 0.19, y: 0.23, zoom: 2.05 },
      belt: { x: 0.39, y: 0.385, zoom: 2.05 },
    },
  },
  {
    id: "look-03",
    name: "Saffron Verandah",
    subtitle: "Marigold weave with antique brass",
    modelSharpImage: "/media/looks/look-03-sharp.webp",
    modelSoftImage: "/media/looks/look-03-soft.webp",
    accentHex: "#dc7e18",
    saree: { id: "nil-saree-03", name: "Saffron Haldi Silk", rupees: 26400, image: "/media/pieces/look-03-saree.webp" },
    blouse: { name: "Forest Zari Border Blouse", rupees: 3800, image: "/media/pieces/look-03-blouse.webp" },
    choker: { name: "Gilded Shell Collar", rupees: 8200, image: "/media/pieces/look-03-choker.webp" },
    earrings: { name: "Crescent Pearl Jhumkas", rupees: 4600, image: "/media/pieces/look-03-earrings.webp" },
    bangles: { name: "Amber Lac & Gold Stack", rupees: 3100, image: "/media/pieces/look-03-bangles.webp" },
    belt: { name: "Sunburst Temple Belt", rupees: 9900, image: "/media/pieces/look-03-belt.webp" },
    anchors: {
      saree: { x: 0.50, y: 0.65, zoom: 1.48 },
      blouse: { x: 0.45, y: 0.25, zoom: 1.92 },
      choker: { x: 0.485, y: 0.175, zoom: 2.08 },
      earrings: { x: 0.48, y: 0.125, zoom: 2.15 },
      bangles: { x: 0.625, y: 0.415, zoom: 2.05 },
      belt: { x: 0.485, y: 0.375, zoom: 2.05 },
    },
  },
  {
    id: "look-04",
    name: "Turquoise Tide",
    subtitle: "Lagoon silk framed in coral rose",
    modelSharpImage: "/media/looks/look-04-sharp.webp",
    modelSoftImage: "/media/looks/look-04-soft.webp",
    accentHex: "#0d7f81",
    saree: { id: "nil-saree-04", name: "Turquoise Kanjivaram with Fish Pallu", rupees: 24600, image: "/media/pieces/look-04-saree.webp" },
    blouse: { name: "Coral Rose Silk Blouse", rupees: 3900, image: "/media/pieces/look-04-blouse.webp" },
    choker: { name: "Coral and Pearl Choker", rupees: 8800, image: "/media/pieces/look-04-choker.webp" },
    earrings: { name: "Coral Jhumka Pair", rupees: 4900, image: "/media/pieces/look-04-earrings.webp" },
    bangles: { name: "Gold and Turquoise Bangles", rupees: 3400, image: "/media/pieces/look-04-bangles.webp" },
    belt: { name: "Conch Shell Ottiyanam", rupees: 10400, image: "/media/pieces/look-04-belt.webp" },
    anchors: {
      saree: { x: 0.50, y: 0.65, zoom: 1.48 },
      blouse: { x: 0.40, y: 0.245, zoom: 1.92 },
      choker: { x: 0.405, y: 0.18, zoom: 2.08 },
      earrings: { x: 0.40, y: 0.125, zoom: 2.15 },
      bangles: { x: 0.63, y: 0.265, zoom: 2.05 },
      belt: { x: 0.40, y: 0.365, zoom: 2.05 },
    },
  },
  {
    id: "look-05",
    name: "Mulberry Dusk",
    subtitle: "Aubergine weave with cream silk",
    modelSharpImage: "/media/looks/look-05-sharp.webp",
    modelSoftImage: "/media/looks/look-05-soft.webp",
    accentHex: "#5c247c",
    saree: { id: "nil-saree-15", name: "Jamuni Royal Paithani", rupees: 46800, image: "/media/pieces/look-05-saree.webp" },
    blouse: { name: "Champagne Zari Blouse", rupees: 4400, image: "/media/pieces/look-05-blouse.webp" },
    choker: { name: "Antique Kundan Choker", rupees: 10200, image: "/media/pieces/look-05-choker.webp" },
    earrings: { name: "Peacock Drop Jhumkas", rupees: 5400, image: "/media/pieces/look-05-earrings.webp" },
    bangles: { name: "Plum & Antique Gold Stack", rupees: 3800, image: "/media/pieces/look-05-bangles.webp" },
    belt: { name: "Carved Floral Ottiyanam", rupees: 11400, image: "/media/pieces/look-05-belt.webp" },
    anchors: {
      saree: { x: 0.47, y: 0.66, zoom: 1.48 },
      blouse: { x: 0.34, y: 0.255, zoom: 1.92 },
      choker: { x: 0.36, y: 0.185, zoom: 2.08 },
      earrings: { x: 0.365, y: 0.132, zoom: 2.15 },
      bangles: { x: 0.14, y: 0.50, zoom: 2.05 },
      belt: { x: 0.365, y: 0.37, zoom: 2.05 },
    },
  },
  {
    id: "look-06",
    name: "Emerald Pavilion",
    subtitle: "Palm-leaf green with honey gold",
    modelSharpImage: "/media/looks/look-06-sharp.webp",
    modelSoftImage: "/media/looks/look-06-soft.webp",
    accentHex: "#1e6e36",
    saree: { id: "nil-saree-14", name: "Pachai Grove Silk", rupees: 27400, image: "/media/pieces/look-06-saree.webp" },
    blouse: { name: "Ochre Raw Silk Blouse", rupees: 3800, image: "/media/pieces/look-06-blouse.webp" },
    choker: { name: "Emerald Bead & Gold Collar", rupees: 9100, image: "/media/pieces/look-06-choker.webp" },
    earrings: { name: "Emerald Cluster Jhumkas", rupees: 4800, image: "/media/pieces/look-06-earrings.webp" },
    bangles: { name: "Grove Green & Gold Stack", rupees: 3300, image: "/media/pieces/look-06-bangles.webp" },
    belt: { name: "Heritage Brass Waistband", rupees: 9600, image: "/media/pieces/look-06-belt.webp" },
    anchors: {
      saree: { x: 0.48, y: 0.65, zoom: 1.48 },
      blouse: { x: 0.38, y: 0.255, zoom: 1.92 },
      choker: { x: 0.39, y: 0.185, zoom: 2.08 },
      earrings: { x: 0.39, y: 0.125, zoom: 2.15 },
      bangles: { x: 0.26, y: 0.47, zoom: 2.05 },
      belt: { x: 0.395, y: 0.365, zoom: 2.05 },
    },
  },
  {
    id: "look-07",
    name: "Kumkum Sanctuary",
    subtitle: "Ceremonial vermilion in full splendour",
    modelSharpImage: "/media/looks/look-07-sharp.webp",
    modelSoftImage: "/media/looks/look-07-soft.webp",
    accentHex: "#a11324",
    saree: { id: "nil-saree-02", name: "Sindoori Temple Weave", rupees: 34200, image: "/media/pieces/look-07-saree.webp" },
    blouse: { name: "Crimson Zari Sleeve Blouse", rupees: 4500, image: "/media/pieces/look-07-blouse.webp" },
    choker: { name: "Palace Kemp Bridal Collar", rupees: 11200, image: "/media/pieces/look-07-choker.webp" },
    earrings: { name: "Mandapam Gold Jhumkas", rupees: 5800, image: "/media/pieces/look-07-earrings.webp" },
    bangles: { name: "Vermilion & Gold Stack", rupees: 4100, image: "/media/pieces/look-07-bangles.webp" },
    belt: { name: "Sculpted Temple Waistband", rupees: 12200, image: "/media/pieces/look-07-belt.webp" },
    anchors: {
      saree: { x: 0.48, y: 0.66, zoom: 1.48 },
      blouse: { x: 0.43, y: 0.255, zoom: 1.92 },
      choker: { x: 0.435, y: 0.185, zoom: 2.08 },
      earrings: { x: 0.435, y: 0.13, zoom: 2.15 },
      bangles: { x: 0.315, y: 0.48, zoom: 2.05 },
      belt: { x: 0.435, y: 0.365, zoom: 2.05 },
    },
  },
  {
    id: "look-08",
    name: "Chandrika Moonrise",
    subtitle: "Warm ivory silk with forest border",
    modelSharpImage: "/media/looks/look-08-sharp.webp",
    modelSoftImage: "/media/looks/look-08-soft.webp",
    accentHex: "#31543d",
    saree: { id: "nil-saree-08", name: "Chandrika Ivory Silk", rupees: 27900, image: "/media/pieces/look-08-saree.webp" },
    blouse: { name: "Emerald Brocade Blouse", rupees: 4100, image: "/media/pieces/look-08-blouse.webp" },
    choker: { name: "Freshwater Pearl & Gold Collar", rupees: 8900, image: "/media/pieces/look-08-choker.webp" },
    earrings: { name: "Pearl Cluster Jhumkas", rupees: 4700, image: "/media/pieces/look-08-earrings.webp" },
    bangles: { name: "Ivory & Gold Filigree Stack", rupees: 3500, image: "/media/pieces/look-08-bangles.webp" },
    belt: { name: "Lotus Bud Waistband", rupees: 9900, image: "/media/pieces/look-08-belt.webp" },
    anchors: {
      saree: { x: 0.49, y: 0.66, zoom: 1.48 },
      blouse: { x: 0.45, y: 0.25, zoom: 1.92 },
      choker: { x: 0.45, y: 0.17, zoom: 2.08 },
      earrings: { x: 0.45, y: 0.125, zoom: 2.15 },
      bangles: { x: 0.38, y: 0.435, zoom: 2.05 },
      belt: { x: 0.455, y: 0.36, zoom: 2.05 },
    },
  },
];

export const FULL_LOOKS: readonly FullLook[] = LOOK_SEEDS.map((seed) => {
  const anchors = seed.anchors ?? DEFAULT_ANCHORS;
  return {
    id: seed.id,
    name: seed.name,
    subtitle: seed.subtitle,
    modelSharpImage: seed.modelSharpImage,
    modelSoftImage: seed.modelSoftImage,
    pieces: [
      {
        id: `${seed.id}-saree`,
        kind: "saree",
        kindLabel: "Saree",
        name: seed.saree.name,
        pricePaise: rupeesToPaise(seed.saree.rupees),
        image: seed.saree.image,
        accentHex: seed.accentHex,
        anchor: { ...anchors.saree, cropLimit: anchors.saree.cropLimit ?? DEFAULT_ANCHORS.saree.cropLimit },
      },
      {
        id: `${seed.id}-blouse`,
        kind: "blouse",
        kindLabel: "Blouse",
        name: seed.blouse.name,
        pricePaise: rupeesToPaise(seed.blouse.rupees),
        image: seed.blouse.image,
        accentHex: seed.accentHex,
        anchor: { ...anchors.blouse, cropLimit: anchors.blouse.cropLimit ?? DEFAULT_ANCHORS.blouse.cropLimit },
      },
      {
        id: `${seed.id}-choker`,
        kind: "choker",
        kindLabel: "Choker",
        name: seed.choker.name,
        pricePaise: rupeesToPaise(seed.choker.rupees),
        image: seed.choker.image,
        accentHex: seed.accentHex,
        anchor: { ...anchors.choker, cropLimit: anchors.choker.cropLimit ?? DEFAULT_ANCHORS.choker.cropLimit },
      },
      {
        id: `${seed.id}-earrings`,
        kind: "earrings",
        kindLabel: "Earrings",
        name: seed.earrings.name,
        pricePaise: rupeesToPaise(seed.earrings.rupees),
        image: seed.earrings.image,
        accentHex: seed.accentHex,
        anchor: { ...anchors.earrings, cropLimit: anchors.earrings.cropLimit ?? DEFAULT_ANCHORS.earrings.cropLimit },
      },
      {
        id: `${seed.id}-bangles`,
        kind: "bangles",
        kindLabel: "Bangles",
        name: seed.bangles.name,
        pricePaise: rupeesToPaise(seed.bangles.rupees),
        image: seed.bangles.image,
        accentHex: seed.accentHex,
        anchor: { ...anchors.bangles, cropLimit: anchors.bangles.cropLimit ?? DEFAULT_ANCHORS.bangles.cropLimit },
      },
      {
        id: `${seed.id}-belt`,
        kind: "belt",
        kindLabel: "Waist belt",
        name: seed.belt.name,
        pricePaise: rupeesToPaise(seed.belt.rupees),
        image: seed.belt.image,
        accentHex: seed.accentHex,
        anchor: { ...anchors.belt, cropLimit: anchors.belt.cropLimit ?? DEFAULT_ANCHORS.belt.cropLimit },
      },
    ],
  };
});

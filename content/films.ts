import type { FilmReel } from "./schemas";
import { CATALOGUE_SAREES } from "./catalogue";

const FILM_SEEDS = [
  {
    id: "reel-01",
    reelNumber: "REEL 01",
    durationLabel: "3.2s",
    durationSeconds: 3.15,
    fabricLabel: "TISSUE KANJIVARAM",
    title: "Ponni Kanjivaram",
    place: "Lamp room, Kanchipuram",
    productId: "nil-saree-07",
    caption: "Burnished honey-gold tissue catching the morning lamp flame along the colonnade.",
  },
  {
    id: "reel-02",
    reelNumber: "REEL 02",
    durationLabel: "3.1s",
    durationSeconds: 3.06,
    fabricLabel: "HAND-BLOCK COTTON",
    title: "Marina Morning",
    place: "Mylapore to the sea",
    productId: "nil-saree-19",
    caption: "Breathable woven checks carried from quiet stone steps toward the sea air.",
  },
  {
    id: "reel-03",
    reelNumber: "REEL 03",
    durationLabel: "3.2s",
    durationSeconds: 3.24,
    fabricLabel: "BANARASI KATAN",
    title: "Kaali Banarasi",
    place: "Studio, Varanasi red",
    productId: "nil-saree-24",
    caption: "Midnight silk crossed with fine gold border lines under warm evening light.",
  },
  {
    id: "reel-04",
    reelNumber: "REEL 04",
    durationLabel: "3.2s",
    durationSeconds: 3.15,
    fabricLabel: "KANJIVARAM SILK",
    title: "Pachai Pattu",
    place: "The bride's chamber",
    productId: "nil-saree-21",
    caption: "Pistachio-olive shot silk paired with antique gold bangles in soft light.",
  },
  {
    id: "reel-05",
    reelNumber: "REEL 05",
    durationLabel: "3.1s",
    durationSeconds: 3.08,
    fabricLabel: "GEORGETTE SILK",
    title: "Galli Sindoor",
    place: "Old-city lanes",
    productId: "nil-saree-13",
    caption: "Weightless wine-red georgette turning smoothly across sunlit courtyard arches.",
  },
] as const;

export const FILM_REELS: readonly FilmReel[] = FILM_SEEDS.map((seed, idx) => {
  const num = String(idx + 1).padStart(2, "0");
  const product = CATALOGUE_SAREES.find((s) => s.id === seed.productId)!;
  return {
    id: seed.id,
    reelNumber: seed.reelNumber,
    durationLabel: seed.durationLabel,
    durationSeconds: seed.durationSeconds,
    fabricLabel: seed.fabricLabel,
    title: seed.title,
    place: seed.place,
    posterImage: `/media/films/reel-${num}-poster.webp`,
    previewVideo: `/media/films/reel-${num}-preview.webm`,
    fullVideo: `/media/films/reel-${num}-full.webm`,
    caption: seed.caption,
    linkedProductId: product.id,
    linkedProductName: product.name,
    linkedProductSlug: product.slug,
    linkedPricePaise: product.pricePaise,
  };
});

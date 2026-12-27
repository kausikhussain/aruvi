import { CATALOGUE_SAREES } from "./catalogue";
import { PUBLISHED_CATALOGUE_MEDIA_PATHS } from "./catalogueAssets";
import { PUBLISHED_RAIL_MEDIA_PATHS } from "./railAssets";
import { FULL_LOOKS } from "./fullLook";
import { HERO_SILKS } from "./hero";
import { MOOD_ROOMS } from "./moods";
import { ENDLESS_PANELS } from "./endless";
import { RAIL_PIECES } from "./rail";
import { FILM_REELS } from "./films";
import { BRIDAL_LOOKS } from "./bridal";
import { PUBLISHED_BRIDAL_MEDIA_PATHS } from "./bridalAssets";

export interface ShotRequestSpec {
  readonly id: string;
  readonly sku: string;
  readonly productName: string;
  readonly view: string;
  readonly framing: string;
  readonly minResolution: string;
  readonly destinationPath: string;
  readonly affectedSection: string;
  readonly releaseBlocking: true;
}

/**
 * Paths currently backed by verified studio photography / trimmed footage under public/media/.
 * Every other path resolves to explicit "shot-required" until generated/supplied.
 */
export const APPROVED_STUDIO_MEDIA_PATHS = new Set<string>([
  "/media/og-image.png",
  "/media/hero/hero-01.webp",
  "/media/hero/hero-02.webp",
  "/media/hero/hero-03.webp",
  "/media/hero/hero-04.webp",
  "/media/hero/hero-05.webp",
  "/media/hero/hero-06.webp",
  "/media/hero/hero-07.webp",
  "/media/hero/hero-08.webp",
  "/media/moods/mood-01.webp",
  "/media/moods/mood-02.webp",
  "/media/moods/mood-03.webp",
  "/media/moods/mood-04.webp",
  "/media/moods/mood-05.webp",
  "/media/moods/mood-06.webp",
  "/media/looks/look-01-sharp.webp",
  "/media/looks/look-01-soft.webp",
  "/media/looks/look-02-sharp.webp",
  "/media/looks/look-02-soft.webp",
  "/media/looks/look-03-sharp.webp",
  "/media/looks/look-03-soft.webp",
  "/media/looks/look-04-sharp.webp",
  "/media/looks/look-04-soft.webp",
  "/media/looks/look-05-sharp.webp",
  "/media/looks/look-05-soft.webp",
  "/media/looks/look-06-sharp.webp",
  "/media/looks/look-06-soft.webp",
  "/media/looks/look-07-sharp.webp",
  "/media/looks/look-07-soft.webp",
  "/media/looks/look-08-sharp.webp",
  "/media/looks/look-08-soft.webp",
  "/media/pieces/look-01-saree.webp",
  "/media/pieces/look-01-blouse.webp",
  "/media/pieces/look-01-choker.webp",
  "/media/pieces/look-01-earrings.webp",
  "/media/pieces/look-01-bangles.webp",
  "/media/pieces/look-01-belt.webp",
  "/media/pieces/look-02-saree.webp",
  "/media/pieces/look-02-blouse.webp",
  "/media/pieces/look-02-choker.webp",
  "/media/pieces/look-02-earrings.webp",
  "/media/pieces/look-02-bangles.webp",
  "/media/pieces/look-02-belt.webp",
  "/media/pieces/look-03-saree.webp",
  "/media/pieces/look-03-blouse.webp",
  "/media/pieces/look-03-choker.webp",
  "/media/pieces/look-03-earrings.webp",
  "/media/pieces/look-03-bangles.webp",
  "/media/pieces/look-03-belt.webp",
  "/media/pieces/look-04-saree.webp",
  "/media/pieces/look-04-blouse.webp",
  "/media/pieces/look-04-choker.webp",
  "/media/pieces/look-04-earrings.webp",
  "/media/pieces/look-04-bangles.webp",
  "/media/pieces/look-04-belt.webp",
  "/media/pieces/look-05-saree.webp",
  "/media/pieces/look-05-blouse.webp",
  "/media/pieces/look-05-choker.webp",
  "/media/pieces/look-05-earrings.webp",
  "/media/pieces/look-05-bangles.webp",
  "/media/pieces/look-05-belt.webp",
  "/media/pieces/look-06-saree.webp",
  "/media/pieces/look-06-blouse.webp",
  "/media/pieces/look-06-choker.webp",
  "/media/pieces/look-06-earrings.webp",
  "/media/pieces/look-06-bangles.webp",
  "/media/pieces/look-06-belt.webp",
  "/media/pieces/look-07-saree.webp",
  "/media/pieces/look-07-blouse.webp",
  "/media/pieces/look-07-choker.webp",
  "/media/pieces/look-07-earrings.webp",
  "/media/pieces/look-07-bangles.webp",
  "/media/pieces/look-07-belt.webp",
  "/media/pieces/look-08-saree.webp",
  "/media/pieces/look-08-blouse.webp",
  "/media/pieces/look-08-choker.webp",
  "/media/pieces/look-08-earrings.webp",
  "/media/pieces/look-08-bangles.webp",
  "/media/pieces/look-08-belt.webp",
  "/media/films/reel-01-poster.webp",
  "/media/films/reel-01-preview.webm",
  "/media/films/reel-01-preview.mp4",
  "/media/films/reel-01-full.webm",
  "/media/films/reel-01-full.mp4",
  "/media/films/reel-02-poster.webp",
  "/media/films/reel-02-preview.webm",
  "/media/films/reel-02-preview.mp4",
  "/media/films/reel-02-full.webm",
  "/media/films/reel-02-full.mp4",
  "/media/films/reel-03-poster.webp",
  "/media/films/reel-03-preview.webm",
  "/media/films/reel-03-preview.mp4",
  "/media/films/reel-03-full.webm",
  "/media/films/reel-03-full.mp4",
  "/media/films/reel-04-poster.webp",
  "/media/films/reel-04-preview.webm",
  "/media/films/reel-04-preview.mp4",
  "/media/films/reel-04-full.webm",
  "/media/films/reel-04-full.mp4",
  "/media/films/reel-05-poster.webp",
  "/media/films/reel-05-preview.webm",
  "/media/films/reel-05-preview.mp4",
  "/media/films/reel-05-full.webm",
  "/media/films/reel-05-full.mp4",
  "/media/endless/zari-ribbon.webp",
  "/media/endless/panel-01.webp",
  "/media/endless/panel-02.webp",
  "/media/endless/panel-03.webp",
  "/media/endless/panel-04.webp",
  "/media/endless/panel-05.webp",
  "/media/endless/panel-06.webp",
  "/media/endless/panel-07.webp",
  "/media/endless/panel-08.webp",
  "/media/endless/panel-09.webp",
  "/media/endless/panel-10.webp",
  ...PUBLISHED_CATALOGUE_MEDIA_PATHS,
  ...PUBLISHED_RAIL_MEDIA_PATHS,
  ...PUBLISHED_BRIDAL_MEDIA_PATHS,
  "/media/textures/weave-normal.webp",
  "/media/textures/zari-border.webp",
]);

export function isApprovedMediaPath(mediaPath: string): boolean {
  return APPROVED_STUDIO_MEDIA_PATHS.has(mediaPath);
}

const requests: ShotRequestSpec[] = [];

// Hero distinct model portraits — only emit shot request for any hero silk without approved cutout
HERO_SILKS.forEach((h, i) => {
  if (isApprovedMediaPath(h.modelImage)) return;
  requests.push({
    id: `shot-hero-${i + 1}`,
    sku: h.productId,
    productName: h.name,
    view: "hero-full-length-cutout",
    framing: "Full-length standing adult model centered on pure #FFFFFF studio sweep wearing exact drape and zari border, crown at top edge, sandals grounded, transparent alpha PNG master",
    minResolution: "1400x2100",
    destinationPath: h.modelImage,
    affectedSection: "Section 01 — Hero",
    releaseBlocking: true,
  });
});

// Six Moods full-bleed lifestyle plates inside temple arches + textile curtain macro photographs
MOOD_ROOMS.forEach((m, i) => {
  if (isApprovedMediaPath(m.womanImage)) return;
  requests.push({
    id: `shot-mood-lifestyle-${i + 1}`,
    sku: `mood-${m.id}`,
    productName: m.title,
    view: "arch-lifestyle-editorial",
    framing:
      i === 3
        ? "Full-bleed portrait of seated smiling adult woman in marigold silk saree against warm sunlit trees for open temple arch reveal"
        : `Full-bleed atmospheric editorial photograph of adult model wearing ${m.title} silk inside warm architectural light`,
    minResolution: "1200x1800",
    destinationPath: m.womanImage,
    affectedSection: "Section 02 — Six Moods",
    releaseBlocking: true,
  });
});

// Try the Look: 8 distinct full-length models + isolated product flat-lay packshots
FULL_LOOKS.forEach((look) => {
  if (isApprovedMediaPath(look.modelSharpImage)) return;
  requests.push({
    id: `shot-look-model-${look.id}`,
    sku: look.id,
    productName: look.name,
    view: "lookbook-full-length-pair-ready",
    framing:
      "Full-length distinct adult model wearing exact complete 6-piece ensemble on seamless #FFFFFF sweep, natural skin pores, high neck clarity for interactive choker/earring/wrist/waist zoom",
    minResolution: "1400x2200",
    destinationPath: look.modelSharpImage,
    affectedSection: "Section 03 — Try the Look (04 & 05)",
    releaseBlocking: true,
  });
});

const seenPiecePaths = new Set<string>();
FULL_LOOKS.forEach((look) => {
  look.pieces.forEach((piece) => {
    if (seenPiecePaths.has(piece.image)) return;
    seenPiecePaths.add(piece.image);
    if (isApprovedMediaPath(piece.image)) return;
    requests.push({
      id: `shot-piece-${piece.id}`,
      sku: piece.id,
      productName: piece.name,
      view: `isolated-${piece.kind}-packshot`,
      framing:
        piece.kind === "belt"
          ? "Overhead horizontal flat-lay packshot on seamless #FFFFFF background showing metal links, gemstones, and clasp cleanly trimmed"
          : `Clean studio packshot on seamless #FFFFFF background showing real seams/folds/clasps of ${piece.name} with zero blank margin padding`,
      minResolution: piece.kind === "belt" ? "1400x520" : "1000x1000",
      destinationPath: piece.image,
      affectedSection: "Section 03 — Try the Look (Right Flat-Lay)",
      releaseBlocking: true,
    });
  });
});

// The Muse: 10 distinct campaign portraits
ENDLESS_PANELS.forEach((e, i) => {
  if (isApprovedMediaPath(e.portraitImage)) return;
  requests.push({
    id: `shot-endless-${i + 1}`,
    sku: e.productId,
    productName: e.name,
    view: "muse-campaign-full-drape",
    framing:
      i === 0
        ? "Full-length editorial portrait in wine georgette saree with sweeping trailing pallu in dramatic studio lighting"
        : `Editorial fashion photograph (${e.name}) for dark theatre framed cloth sequence`,
    minResolution: "1200x1600",
    destinationPath: e.portraitImage,
    affectedSection: "Section 04 — The Muse",
    releaseBlocking: true,
  });
});

// All Sarees: distinct photographed portraits per SKU
CATALOGUE_SAREES.forEach((s) => {
  if (isApprovedMediaPath(s.image)) return;
  requests.push({
    id: `shot-catalogue-${s.id}`,
    sku: s.id,
    productName: s.name,
    view: "card-upper-three-quarter-portrait",
    framing:
      s.id === "nil-saree-11"
        ? "Seated marigold linen saree portrait filling 480x600 card with head extending 60px above top rounded mask and pleats grounded at zari divider"
        : `Distinct natural portrait wearing ${s.name} filling card body with clean alpha head breakout`,
    minResolution: "1000x1350",
    destinationPath: s.image,
    affectedSection: "Section 05 — All Sarees (Catalogue & Detail)",
    releaseBlocking: true,
  });
});

// The Rail: genuine front & back hanger photographs
RAIL_PIECES.forEach((r) => {
  if (!isApprovedMediaPath(r.frontImage)) {
    requests.push({
      id: `shot-rail-front-${r.id}`,
      sku: r.productId,
      productName: `${r.name} (Front)`,
      view: "hanger-front",
      framing:
        "Photographed folded saree or blouse on polished wood hanger with contoured metal hook aligned cleanly to angled brass rail, natural gravity pleats and overlap thickness",
      minResolution: "900x1350",
      destinationPath: r.frontImage,
      affectedSection: "Section 06 — The Rail",
      releaseBlocking: true,
    });
  }
  if (!isApprovedMediaPath(r.backImage)) {
    requests.push({
      id: `shot-rail-back-${r.id}`,
      sku: r.productId,
      productName: `${r.name} (Back)`,
      view: "hanger-back",
      framing:
        "Genuine opposite/reverse angle photograph of garment on hanger (blouse back cut/ties or reverse pallu fold — never horizontally mirrored front)",
      minResolution: "900x1350",
      destinationPath: r.backImage,
      affectedSection: "Section 06 — The Rail Detail",
      releaseBlocking: true,
    });
  }
});

// Films: 5 genuine vertical motion reels & authentic extracted frame posters
FILM_REELS.forEach((f) => {
  if (isApprovedMediaPath(f.fullVideo)) return;
  requests.push({
    id: `shot-film-${f.id}`,
    sku: f.linkedProductId,
    productName: f.title,
    view: "9x16-video-and-frame-poster",
    framing: `Live-action 9:16 editorial film (${f.durationLabel}, ${f.place}) + authentic still extracted from actual footage frame`,
    minResolution: "1080x1920 (MP4/WebM + WebP frame)",
    destinationPath: f.fullVideo,
    affectedSection: "Section 07 — Silk, in motion",
    releaseBlocking: true,
  });
});

// Bridal: architectural corridor photograph + 7 bridal portraits + brass kutthuvilakku studio cutout
if (!isApprovedMediaPath("/media/bridal/corridor-bg.webp")) {
  requests.push({
    id: "shot-bridal-corridor",
    sku: "bridal-corridor-env",
    productName: "Temple Carved Stone Corridor",
    view: "architectural-background",
    framing: "Symmetrical sandstone carved pillar mandapam corridor in warm twilight ambient light",
    minResolution: "1920x1080",
    destinationPath: "/media/bridal/corridor-bg.webp",
    affectedSection: "Section 08 — Bridal Collection",
    releaseBlocking: true,
  });
}
if (!isApprovedMediaPath("/media/bridal/lamp.webp")) {
  requests.push({
    id: "shot-bridal-lamp",
    sku: "bridal-lamp-prop",
    productName: "Antique Brass Kutthuvilakku Standing Lamp",
    view: "isolated-brass-prop-cutout",
    framing: "Front studio packshot of traditional carved brass tall oil lamp on white background",
    minResolution: "600x1000",
    destinationPath: "/media/bridal/lamp.webp",
    affectedSection: "Section 08 — Bridal Collection",
    releaseBlocking: true,
  });
}

BRIDAL_LOOKS.forEach((b) => {
  if (isApprovedMediaPath(b.brideImage)) return;
  requests.push({
    id: `shot-bridal-bride-${b.id}`,
    sku: b.productId,
    productName: b.name,
    view: "bridal-portrait-neutral-lit",
    framing:
      "Authentic adult bride seated/posed inside marigold arch under warm candlelit direction preserving true saree color and natural skin tone",
    minResolution: "1200x1800",
    destinationPath: b.brideImage,
    affectedSection: "Section 08 — Bridal Collection",
    releaseBlocking: true,
  });
});

export const SHOT_REQUESTS: readonly ShotRequestSpec[] = requests;

const SHOT_BY_PATH = new Map(SHOT_REQUESTS.map((r) => [r.destinationPath, r]));

export function getShotRequestForPath(mediaPath: string): ShotRequestSpec | undefined {
  const direct = SHOT_BY_PATH.get(mediaPath);
  if (direct) return direct;
  if (mediaPath.endsWith("-soft.webp")) {
    return SHOT_BY_PATH.get(mediaPath.replace(/-soft\.webp$/, "-sharp.webp"));
  }
  const wallMatch = mediaPath.match(/^\/media\/moods\/wall-(\d+)\.webp$/);
  if (wallMatch) {
    return SHOT_BY_PATH.get(`/media/moods/mood-${wallMatch[1]}.webp`);
  }
  const filmMatch = mediaPath.match(/^\/media\/films\/(reel-\d+)-(?:poster\.webp|preview\.webm|full\.webm)$/);
  if (filmMatch) {
    return SHOT_BY_PATH.get(`/media/films/${filmMatch[1]}-full.webm`);
  }
  return undefined;
}

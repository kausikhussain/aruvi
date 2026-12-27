import {
  AssetManifestEntrySchema,
  type AssetManifestEntry,
  type AssetManifestEntryInput,
} from "./schemas";
import { HERO_SILKS } from "./hero";
import { MOOD_ROOMS } from "./moods";
import { FULL_LOOKS } from "./fullLook";
import { ENDLESS_PANELS } from "./endless";
import { CATALOGUE_SAREES } from "./catalogue";
import { RAIL_PIECES } from "./rail";
import { FILM_REELS } from "./films";
import { BRIDAL_LOOKS } from "./bridal";
import { BRIDAL_SOURCE_ASSETS } from "./bridalAssets";
import { isApprovedMediaPath } from "./shotRequests";

const entries: AssetManifestEntry[] = [];

function pushAsset(entry: AssetManifestEntryInput) {
  entries.push(AssetManifestEntrySchema.parse(entry));
}

HERO_SILKS.forEach((h, i) => {
  const approved = isApprovedMediaPath(h.modelImage);
  pushAsset({
    id: `hero-model-${i + 1}`,
    section: "hero",
    role: "hero-worn",
    path: h.modelImage,
    avifPath: h.modelImage.replace(".webp", ".avif"),
    webpPath: h.modelImage,
    width: 900,
    height: 1350,
    aspectRatio: Number((900 / 1350).toFixed(4)),
    focalPoint: { x: 0.5, y: 0.24 },
    alt: `Full-length portrait wearing ${h.name} (${h.weaveLine})`,
    creator: approved ? "ARUVI Studio Photography Pipeline" : "Pending Live Shoot",
    licenseOrSource: approved
      ? "ARUVI Synthetic Editorial Showcase Cutout (unique portrait per SKU)"
      : "Shot request registered — distinct per-SKU model portrait required",
    consentStatus: approved ? "synthetic-editorial" : "pending-model-release",
    rightsStatus: "pending",
    compressionStatus: "optimized-webp-avif",
    publicationStatus: approved ? "published" : "unpublished",
    status: approved ? "generated-demo" : "real-missing",
    notes: approved
      ? "Matted transparent WebP/AVIF synthetic editorial showcase cutout (awaiting physical studio & adult model release replacement for live commercial launch)."
      : "Blocked on distinct per-SKU full-length studio portrait.",
  });
});

MOOD_ROOMS.forEach((m, i) => {
  const approved = isApprovedMediaPath(m.womanImage);
  pushAsset({
    id: `mood-room-${i + 1}`,
    section: "moods",
    path: m.womanImage,
    avifPath: m.womanImage.replace(".webp", ".avif"),
    webpPath: m.womanImage,
    width: 1200,
    height: 1800,
    alt: `${m.title} room portrait — ${m.caption}`,
    creator: approved ? "ARUVI Studio Photography Pipeline" : "Pending Live Shoot",
    licenseOrSource: approved ? "ARUVI Editorial Lifestyle Photograph" : "Shot request registered — outdoor lifestyle shoot required",
    consentStatus: approved ? "synthetic-editorial" : "pending-model-release",
    publicationStatus: approved ? "published" : "unpublished",
    status: approved ? "generated-demo" : "real-missing",
  });
});

FULL_LOOKS.forEach((l, i) => {
  const sharpApproved = isApprovedMediaPath(l.modelSharpImage);
  const softApproved = isApprovedMediaPath(l.modelSoftImage);
  pushAsset({
    id: `full-look-sharp-${i + 1}`,
    section: "full-look",
    path: l.modelSharpImage,
    avifPath: l.modelSharpImage.replace(".webp", ".avif"),
    webpPath: l.modelSharpImage,
    width: 700,
    height: 1100,
    alt: `${l.name} full look ensemble`,
    creator: sharpApproved ? "ARUVI Studio Photography Pipeline" : "Pending Live Shoot",
    licenseOrSource: sharpApproved ? "ARUVI Studio Matted Full-Length Cutout" : "Shot request registered — distinct look model shoot required",
    consentStatus: sharpApproved ? "synthetic-editorial" : "pending-model-release",
    publicationStatus: sharpApproved ? "published" : "unpublished",
    status: sharpApproved ? "generated-demo" : "real-missing",
  });
  pushAsset({
    id: `full-look-soft-${i + 1}`,
    section: "full-look",
    path: l.modelSoftImage,
    avifPath: l.modelSoftImage.replace(".webp", ".avif"),
    webpPath: l.modelSoftImage,
    width: 700,
    height: 1100,
    alt: `${l.name} soft-focus background figure`,
    creator: softApproved ? "ARUVI Studio Photography Pipeline" : "Pending Live Shoot",
    licenseOrSource: softApproved ? "ARUVI Studio Pre-blurred Cutout" : "Shot request registered — derived from distinct look model",
    consentStatus: softApproved ? "synthetic-editorial" : "pending-model-release",
    publicationStatus: softApproved ? "published" : "unpublished",
    status: softApproved ? "generated-demo" : "real-missing",
  });
});

const seenPieces = new Set<string>();
FULL_LOOKS.forEach((l) => {
  l.pieces.forEach((p) => {
    if (seenPieces.has(p.image)) return;
    seenPieces.add(p.image);
    const approved = isApprovedMediaPath(p.image);
    pushAsset({
      id: `piece-${seenPieces.size}`,
      section: "full-look",
      path: p.image,
      avifPath: p.image.replace(".webp", ".avif"),
      webpPath: p.image,
      width: p.kind === "belt" ? 700 : 560,
      height: p.kind === "belt" ? 260 : 560,
      alt: `${p.name} (${p.kindLabel})`,
      creator: approved ? "ARUVI Studio Photography Pipeline" : "Pending Live Shoot",
      licenseOrSource: approved ? "ARUVI Matted Studio Packshot on White" : "Shot request registered — isolated studio packshot required",
      publicationStatus: approved ? "published" : "unpublished",
      status: approved ? "generated-demo" : "real-missing",
    });
  });
});

ENDLESS_PANELS.forEach((e, i) => {
  const approved = isApprovedMediaPath(e.portraitImage);
  pushAsset({
    id: `endless-panel-${i + 1}`,
    section: "endless",
    path: e.portraitImage,
    avifPath: e.portraitImage.replace(".webp", ".avif"),
    webpPath: e.portraitImage,
    width: 900,
    height: 1350,
    alt: `${e.name} woven editorial panel`,
    creator: approved ? "ARUVI Studio Photography Pipeline" : "Pending Live Shoot",
    licenseOrSource: approved ? "ARUVI Campaign Editorial Frame" : "Shot request registered — campaign portrait required",
    consentStatus: approved ? "synthetic-editorial" : "pending-model-release",
    publicationStatus: approved ? "published" : "unpublished",
    status: approved ? "generated-demo" : "real-missing",
  });
});

const zariRibbonApproved = isApprovedMediaPath("/media/endless/zari-ribbon.webp");
pushAsset({
  id: "endless-zari-ribbon",
  section: "endless",
  path: "/media/endless/zari-ribbon.webp",
  avifPath: "/media/endless/zari-ribbon.avif",
  webpPath: "/media/endless/zari-ribbon.webp",
  width: 1024,
  height: 1536,
  alt: "Woven crimson silk ribbon with lotus-vine zari border, temple teeth, and paisley pillars",
  creator: zariRibbonApproved ? "ARUVI Studio Photography Pipeline" : "Pending Textile Plate",
  licenseOrSource: zariRibbonApproved ? "ARUVI Endless Ribbon Cloth Texture (ZARI.webp)" : "Shot request registered",
  consentStatus: "not-applicable-synthetic",
  publicationStatus: zariRibbonApproved ? "published" : "unpublished",
  status: zariRibbonApproved ? "generated-demo" : "real-missing",
});

CATALOGUE_SAREES.forEach((s, i) => {
  const approved = isApprovedMediaPath(s.image);
  pushAsset({
    id: `catalogue-saree-${i + 1}`,
    section: "catalogue",
    path: s.image,
    avifPath: s.image.replace(".webp", ".avif"),
    webpPath: s.image,
    width: approved ? 800 : 720,
    height: approved ? 1200 : 1080,
    alt: `${s.name} — ${s.category} saree`,
    creator: approved ? "ARUVI Studio Photography Pipeline" : "Pending Live Shoot",
    licenseOrSource: approved ? "ARUVI Studio Catalogue Portrait" : "Shot request registered — distinct SKU model portrait required",
    consentStatus: approved ? "synthetic-editorial" : "pending-model-release",
    publicationStatus: approved ? "published" : "unpublished",
    status: approved ? "generated-demo" : "real-missing",
    notes: "Real model cutout photograph to be supplied before commercial release.",
  });
});

RAIL_PIECES.forEach((r, i) => {
  const fApproved = isApprovedMediaPath(r.frontImage);
  const bApproved = isApprovedMediaPath(r.backImage);
  pushAsset({
    id: `rail-front-${i + 1}`,
    section: "rail",
    path: r.frontImage,
    avifPath: r.frontImage.replace(".webp", ".avif"),
    webpPath: r.frontImage,
    width: fApproved ? 660 : 600,
    height: fApproved ? 1100 : 840,
    alt: `${r.name} front view on wooden hanger`,
    creator: fApproved ? "ARUVI Studio Photography Pipeline" : "Pending Live Shoot",
    licenseOrSource: fApproved ? "ARUVI Hanging Studio Cutout (Front)" : "Shot request registered — front hanger studio shoot required",
    publicationStatus: fApproved ? "published" : "unpublished",
    status: fApproved ? "generated-demo" : "real-missing",
  });
  pushAsset({
    id: `rail-back-${i + 1}`,
    section: "rail",
    path: r.backImage,
    avifPath: r.backImage.replace(".webp", ".avif"),
    webpPath: r.backImage,
    width: 600,
    height: 840,
    alt: `${r.name} back view on wooden hanger`,
    creator: bApproved ? "ARUVI Studio Photography Pipeline" : "Pending Live Shoot",
    licenseOrSource: bApproved ? "ARUVI Hanging Studio Cutout (Back)" : "Shot request registered — separate rear hanger studio shoot required",
    publicationStatus: bApproved ? "published" : "unpublished",
    status: bApproved ? "generated-demo" : "real-missing",
  });
});

FILM_REELS.forEach((f, i) => {
  const pApproved = isApprovedMediaPath(f.posterImage);
  const pvApproved = isApprovedMediaPath(f.previewVideo);
  const fvApproved = isApprovedMediaPath(f.fullVideo);
  pushAsset({
    id: `film-poster-${i + 1}`,
    section: "films",
    path: f.posterImage,
    avifPath: f.posterImage.replace(".webp", ".avif"),
    webpPath: f.posterImage,
    width: 540,
    height: 960,
    alt: `${f.title} (${f.fabricLabel}) reel poster`,
    creator: pApproved ? "ARUVI Studio Photography Pipeline" : "Pending Film Frame",
    licenseOrSource: pApproved ? "ARUVI Frame-Extracted Film Still" : "Shot request registered — extract still from live 9:16 shoot",
    consentStatus: pApproved ? "synthetic-editorial" : "pending-model-release",
    compressionStatus: "optimized-webp-avif",
    publicationStatus: pApproved ? "published" : "unpublished",
    status: pApproved ? "generated-demo" : "real-missing",
  });
  pushAsset({
    id: `film-preview-${i + 1}`,
    section: "films",
    path: f.previewVideo,
    width: 360,
    height: 640,
    alt: `${f.title} muted preview clip`,
    creator: pvApproved ? "ARUVI Film Unit" : "Pending Video Shoot",
    licenseOrSource: pvApproved ? "ARUVI 9:16 Trimmed Film Preview (MP4/WebM)" : "Shot request registered — real 9:16 vertical video required",
    consentStatus: pvApproved ? "synthetic-editorial" : "pending-model-release",
    compressionStatus: "vp9-webm",
    publicationStatus: pvApproved ? "published" : "unpublished",
    status: pvApproved ? "recorded-demo" : "real-missing",
  });
  pushAsset({
    id: `film-full-${i + 1}`,
    section: "films",
    path: f.fullVideo,
    width: 540,
    height: 960,
    alt: `${f.title} full reel`,
    creator: fvApproved ? "ARUVI Film Unit" : "Pending Video Shoot",
    licenseOrSource: fvApproved ? "ARUVI 9:16 Trimmed Film Reel (MP4/WebM)" : "Shot request registered — real 9:16 vertical film required",
    consentStatus: fvApproved ? "synthetic-editorial" : "pending-model-release",
    compressionStatus: "vp9-webm",
    publicationStatus: fvApproved ? "published" : "unpublished",
    status: fvApproved ? "recorded-demo" : "real-missing",
  });
});

BRIDAL_LOOKS.forEach((b, i) => {
  const approved = isApprovedMediaPath(b.brideImage);
  pushAsset({
    id: `bridal-bride-${i + 1}`,
    section: "bridal",
    path: b.brideImage,
    avifPath: b.brideImage.replace(".webp", ".avif"),
    webpPath: b.brideImage,
    width: approved ? 960 : 780,
    height: approved ? 1440 : 1220,
    alt: `${b.name} bridal silhouette`,
    creator: approved ? "ARUVI Studio Photography Pipeline" : "Pending Live Shoot",
    licenseOrSource: approved ? "ARUVI Bridal Studio Portrait" : "Shot request registered — adult bridal portrait under warm mandapa lighting required",
    consentStatus: approved ? "synthetic-editorial" : "pending-model-release",
    publicationStatus: approved ? "published" : "unpublished",
    status: approved ? "generated-demo" : "real-missing",
  });
});

const corridorApproved = isApprovedMediaPath("/media/bridal/corridor-bg.webp");
pushAsset({
  id: "bridal-corridor-bg",
  section: "bridal",
  path: "/media/bridal/corridor-bg.webp",
  avifPath: "/media/bridal/corridor-bg.avif",
  webpPath: "/media/bridal/corridor-bg.webp",
  width: corridorApproved ? 1920 : 1600,
  height: corridorApproved ? 960 : 900,
  alt: "Pre-dawn stone temple corridor framed with marigold garland arch",
  creator: corridorApproved ? "ARUVI Studio Photography Pipeline" : "Pending Location Plate",
  licenseOrSource: corridorApproved ? "ARUVI Stone Corridor Plate" : "Shot request registered — sculpted mandapa corridor plate required",
  publicationStatus: corridorApproved ? "published" : "unpublished",
  status: corridorApproved ? "generated-demo" : "real-missing",
});

const lampApproved = isApprovedMediaPath("/media/bridal/lamp.webp");
pushAsset({
  id: "bridal-lamp",
  section: "bridal",
  path: "/media/bridal/lamp.webp",
  avifPath: "/media/bridal/lamp.avif",
  webpPath: "/media/bridal/lamp.webp",
  width: lampApproved ? 560 : 180,
  height: lampApproved ? 984 : 300,
  alt: "Brass standing oil lamp (kuthuvilakku)",
  creator: lampApproved ? "ARUVI Studio Photography Pipeline" : "Pending Studio Plate",
  licenseOrSource: lampApproved ? "ARUVI Brass Lamp Cutout" : "Shot request registered — authentic antique brass kutthuvilakku studio cutout required",
  publicationStatus: lampApproved ? "published" : "unpublished",
  status: lampApproved ? "generated-demo" : "real-missing",
});

for (const asset of BRIDAL_SOURCE_ASSETS) {
  if (
    asset.assetType === "bride-portrait" ||
    asset.id === "bridal-corridor-env" ||
    asset.id === "bridal-lamp-prop"
  ) {
    continue;
  }
  pushAsset({
    id: asset.id,
    section: "bridal",
    path: asset.path,
    avifPath: asset.avifPath,
    webpPath: asset.path,
    width: asset.width,
    height: asset.height,
    alt: asset.visualSummary,
    creator: "ARUVI Studio Photography Pipeline",
    licenseOrSource: "ARUVI Seven Lamps Studio Layer",
    consentStatus: "synthetic-editorial",
    publicationStatus: "published",
    status: "generated-demo",
  });
}

pushAsset({
  id: "texture-weave-normal",
  section: "shared",
  path: "/media/textures/weave-normal.webp",
  avifPath: "/media/textures/weave-normal.avif",
  webpPath: "/media/textures/weave-normal.webp",
  width: 512,
  height: 512,
  alt: "Seamless warp/weft silk weave tangent normal map",
  licenseOrSource: "ARUVI Procedural Normal Map",
  status: "procedural",
});

pushAsset({
  id: "texture-zari-border",
  section: "shared",
  role: "material-texture",
  path: "/media/textures/zari-border.webp",
  avifPath: "/media/textures/zari-border.avif",
  webpPath: "/media/textures/zari-border.webp",
  width: 1024,
  height: 256,
  aspectRatio: 4,
  focalPoint: { x: 0.5, y: 0.5 },
  alt: "Seamless woven gold-tone temple zari border texture",
  licenseOrSource: "ARUVI Procedural Zari Strip",
  rightsStatus: "approved",
  status: "procedural",
});

pushAsset({
  id: "social-og-image",
  section: "shared",
  role: "social-og",
  path: "/media/og-image.png",
  width: 1200,
  height: 630,
  aspectRatio: Number((1200 / 630).toFixed(4)),
  focalPoint: { x: 0.5, y: 0.5 },
  alt: "ARUVI Digital Silk Atelier editorial social preview banner",
  creator: "ARUVI Brand & Studio Pipeline",
  licenseOrSource: "ARUVI Brand OpenGraph Banner (1200x630 PNG)",
  consentStatus: "not-applicable-synthetic",
  rightsStatus: "approved",
  compressionStatus: "lossless-png",
  publicationStatus: "published",
  status: "generated-demo",
  notes: "OpenGraph share preview banner generated at scripts/studio-matte.mjs og.",
});

function inferAssetRole(entry: AssetManifestEntry): AssetManifestEntry["role"] {
  if (entry.id === "social-og-image") return "social-og";
  if (entry.id === "endless-zari-ribbon") return "material-texture";
  if (entry.section === "hero") return "hero-worn";
  if (entry.section === "moods" || entry.section === "endless" || entry.section === "bridal") {
    return "editorial-worn";
  }
  if (entry.section === "full-look") {
    if (entry.id.startsWith("full-look-")) return "editorial-worn";
    if (/saree|blouse/i.test(`${entry.path} ${entry.alt}`)) return "product-front";
    return "jewellery";
  }
  if (entry.section === "catalogue") return "product-front";
  if (entry.section === "rail") return entry.id.includes("back") ? "product-back" : "product-front";
  if (entry.section === "films") return "film-poster";
  return "material-texture";
}

function inferFocalPoint(entry: AssetManifestEntry): { x: number; y: number } {
  const role = inferAssetRole(entry);
  if (role === "hero-worn") return { x: 0.5, y: 0.24 };
  if (role === "editorial-worn") return { x: 0.5, y: 0.3 };
  if (role === "film-poster") return { x: 0.5, y: 0.3 };
  if (role === "product-front" && entry.section === "catalogue") return { x: 0.5, y: 0.35 };
  return { x: 0.5, y: 0.5 };
}

export const ASSETS_MANIFEST: readonly AssetManifestEntry[] = entries.map((entry) => {
  const role = inferAssetRole(entry);
  const aspectRatio = Number((entry.width / entry.height).toFixed(4));
  const focalPoint = inferFocalPoint(entry);
  const isApprovedAsset =
    entry.consentStatus === "cleared" ||
    entry.status === "procedural" ||
    entry.id === "social-og-image";
  const rightsStatus: AssetManifestEntry["rightsStatus"] = isApprovedAsset ? "approved" : "pending";
  return {
    ...entry,
    role,
    aspectRatio,
    focalPoint,
    rightsStatus,
  };
});

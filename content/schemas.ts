import { z } from "zod";

export const SilkMaterialSchema = z.object({
  warpHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  weftHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  zariHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  borderHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  pattern: z.enum([
    "butti-paisley",
    "temple-checks",
    "brocade-floral",
    "peacock-zari",
    "tissue-shimmer",
    "linen-slub",
    "organza-sheer",
    "stripes-zari",
  ]),
  roughness: z.number().min(0.1).max(0.95),
  metallic: z.number().min(0).max(1),
  sheenStrength: z.number().min(0).max(2),
});

export const SareeCategorySchema = z.enum([
  "Kanjivaram",
  "Banarasi & Paithani",
  "Bridal",
  "Soft Silk",
  "Georgette",
  "Cotton",
]);

export const SareeColorSchema = z.enum([
  "Red",
  "Pink",
  "Blue",
  "Green",
  "Purple",
  "Gold",
  "Other",
]);

export const PublicationStatusSchema = z.enum(["published", "unpublished"]);

export const AssetRightsStatusSchema = z.enum([
  "approved-merchant",
  "generated-editorial",
  "procedural-demo",
  "real-missing",
]);

export const CatalogueSareeSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  category: SareeCategorySchema,
  color: SareeColorSchema,
  weaveLabel: z.string().min(1),
  description: z.string().min(1),
  pricePaise: z.number().int().positive(),
  image: z.string().min(1),
  haloAccent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  cardBaseHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  material: SilkMaterialSchema,
  blouseIncluded: z.boolean(),
  stockCount: z.number().int().nonnegative().optional(),
  publicationStatus: PublicationStatusSchema.default("published"),
  assetRightsStatus: AssetRightsStatusSchema.default("real-missing"),
  demoOnly: z.literal(true),
});

export const HeroSilkSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  weaveLine: z.string().min(1),
  description: z.string().min(1),
  pricePaise: z.number().int().positive(),
  swatchPrimary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  swatchSecondary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  swatchAccent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  modelImage: z.string().min(1),
  linkedLookIndex: z.number().int().min(0).max(7).optional(),
  linkedRailPieceId: z.string().min(1).optional(),
  linkedRailCategory: z.string().min(1).optional(),
  material: SilkMaterialSchema,
});

export const MoodRoomSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  caption: z.string().min(1),
  targetSectionId: z.string().min(1),
  targetFilterCategory: SareeCategorySchema.optional(),
  wallImage: z.string().min(1),
  womanImage: z.string().min(1),
  curtainMaterial: SilkMaterialSchema,
  accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export const LookPieceKindSchema = z.enum([
  "saree",
  "blouse",
  "choker",
  "earrings",
  "bangles",
  "belt",
]);

export const LookPieceSchema = z.object({
  id: z.string().min(1),
  kind: LookPieceKindSchema,
  kindLabel: z.string().min(1),
  name: z.string().min(1),
  pricePaise: z.number().int().positive(),
  image: z.string().min(1),
  accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  anchor: z.object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    zoom: z.number().min(1).max(3.5),
    cropLimit: z.number().min(0.1).max(1).default(0.42),
  }),
});

export const FullLookSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  subtitle: z.string().min(1),
  modelSharpImage: z.string().min(1),
  modelSoftImage: z.string().min(1),
  pieces: z.array(LookPieceSchema).length(6),
});

export const EndlessPanelSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  slug: z.string().min(1),
  fabricLabel: z.string().min(1),
  name: z.string().min(1),
  line: z.string().min(1),
  pricePaise: z.number().int().positive(),
  portraitImage: z.string().min(1),
  panelTintHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export const RailCategorySchema = z.enum([
  "All pieces",
  "Silk Sarees",
  "Half Sarees",
  "Full-Sleeve Blouses",
  "Half-Sleeve Blouses",
  "Checked Sarees",
  "Zari & Brocade",
]);

export const RailPieceSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  kindLabel: z.string().min(1),
  categories: z.array(RailCategorySchema).min(1),
  pricePaise: z.number().int().positive(),
  frontImage: z.string().min(1),
  backImage: z.string().min(1),
  hasSizes: z.boolean(),
  sizes: z.array(z.string()).optional(),
  demoAvailabilityNote: z.string().min(1),
  material: SilkMaterialSchema,
});

export const FilmReelSchema = z.object({
  id: z.string().min(1),
  reelNumber: z.string().min(1),
  durationLabel: z.string().min(1),
  durationSeconds: z.number().positive(),
  fabricLabel: z.string().min(1),
  title: z.string().min(1),
  place: z.string().min(1),
  posterImage: z.string().min(1),
  previewVideo: z.string().min(1),
  fullVideo: z.string().min(1),
  caption: z.string().min(1),
  linkedProductId: z.string().min(1),
  linkedProductName: z.string().min(1),
  linkedProductSlug: z.string().min(1),
  linkedPricePaise: z.number().int().positive(),
});

export const BridalLookSchema = z.object({
  id: z.string().min(1),
  lampIndex: z.number().int().min(0).max(6),
  productId: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  subtitle: z.string().min(1),
  pricePaise: z.number().int().positive(),
  brideImage: z.string().min(1),
  glowHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  material: SilkMaterialSchema,
});

export const LoomSilkSchema = z.object({
  id: z.string().min(1),
  productId: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  weaveTag: z.string().min(1),
  pricePaise: z.number().int().positive(),
  swatchHexA: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  swatchHexB: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  swatchZariHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  motifType: z.enum([
    "checks-crimson",
    "royal-stripe",
    "ivory-butti",
    "madras-checks",
    "shot-magenta",
    "gold-brocade",
    "olive-gold",
    "teal-temple",
    "rose-plaid",
  ]),
  material: SilkMaterialSchema,
});

export const AssetStatusSchema = z.enum([
  "generated-demo",
  "procedural",
  "recorded-demo",
  "real-missing",
]);

export const AssetRoleSchema = z.enum([
  "hero-worn",
  "editorial-worn",
  "product-front",
  "product-back",
  "jewellery",
  "detail",
  "film-poster",
  "material-texture",
  "social-og",
]);

export const ManifestRightsStatusSchema = z.enum(["approved", "pending", "rejected"]);

export const AssetManifestEntrySchema = z.object({
  id: z.string().min(1),
  section: z.string().min(1),
  role: AssetRoleSchema.default("detail"),
  path: z.string().min(1),
  avifPath: z.string().optional(),
  webpPath: z.string().optional(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  aspectRatio: z.number().positive().default(1),
  focalPoint: z
    .object({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
    })
    .default({ x: 0.5, y: 0.5 }),
  alt: z.string().min(1),
  creator: z.string().min(1).default("ARUVI Creative Engineering"),
  licenseOrSource: z.string().min(1),
  consentStatus: z
    .enum(["not-applicable-synthetic", "synthetic-editorial", "pending-model-release", "cleared"])
    .default("not-applicable-synthetic"),
  rightsStatus: ManifestRightsStatusSchema.default("pending"),
  compressionStatus: z.enum(["optimized-webp-avif", "vp9-webm", "lossless-png"]).default("optimized-webp-avif"),
  publicationStatus: PublicationStatusSchema.default("published"),
  status: AssetStatusSchema,
  notes: z.string().optional(),
});

export type SilkMaterial = z.infer<typeof SilkMaterialSchema>;
export type SareeCategory = z.infer<typeof SareeCategorySchema>;
export type SareeColor = z.infer<typeof SareeColorSchema>;
export type CatalogueSaree = z.infer<typeof CatalogueSareeSchema>;
export type HeroSilk = z.infer<typeof HeroSilkSchema>;
export type MoodRoom = z.infer<typeof MoodRoomSchema>;
export type LookPieceKind = z.infer<typeof LookPieceKindSchema>;
export type LookPiece = z.infer<typeof LookPieceSchema>;
export type FullLook = z.infer<typeof FullLookSchema>;
export type EndlessPanel = z.infer<typeof EndlessPanelSchema>;
export type RailCategory = z.infer<typeof RailCategorySchema>;
export type RailPiece = z.infer<typeof RailPieceSchema>;
export type FilmReel = z.infer<typeof FilmReelSchema>;
export type BridalLook = z.infer<typeof BridalLookSchema>;
export type LoomSilk = z.infer<typeof LoomSilkSchema>;
export type AssetManifestEntry = z.infer<typeof AssetManifestEntrySchema>;
export type AssetManifestEntryInput = z.input<typeof AssetManifestEntrySchema>;

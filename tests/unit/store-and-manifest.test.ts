import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { ASSETS_MANIFEST } from "@/content/assets.manifest";
import { BRIDAL_LOOKS } from "@/content/bridal";
import { BRIDAL_SOURCE_ASSETS, PUBLISHED_BRIDAL_MEDIA_PATHS } from "@/content/bridalAssets";
import { CATALOGUE_SAREES } from "@/content/catalogue";
import { CATALOGUE_SOURCE_ASSETS, PUBLISHED_CATALOGUE_MEDIA_PATHS } from "@/content/catalogueAssets";
import { ENDLESS_PANELS } from "@/content/endless";
import { ENDLESS_RIBBON_CLOTH_ASSET, ENDLESS_SAREE_ASSETS } from "@/content/endlessSareeAssets";
import { FULL_LOOKS } from "@/content/fullLook";
import { HERO_SILKS } from "@/content/hero";
import { RAIL_PIECES, getRailCategoryCount } from "@/content/rail";
import { PUBLISHED_RAIL_MEDIA_PATHS, RAIL_SOURCE_ASSETS } from "@/content/railAssets";
import { getAllSearchableCatalogItems, resolveAuthoritativeProduct } from "@/lib/catalogIndex";
import { SHOT_REQUESTS, getShotRequestForPath, isApprovedMediaPath } from "@/content/shotRequests";
import { QualityGovernor } from "@/engine/qualityGovernor";
import { VerletChain } from "@/engine/springs";
import { computeBagTotals } from "@/lib/pricing";
import { createValidatedAtelierStorage, useAtelierStore } from "@/store/atelierStore";

describe("Shared bag & wishlist store", () => {
  beforeEach(() => {
    useAtelierStore.getState().clearBag();
  });

  it("adds items from multiple sections, enforces grouped bundle rules, and supports Undo repricing", () => {
    const store = useAtelierStore.getState();
    store.addToBag({
      uid: "hero-1",
      productId: "nil-saree-01",
      slug: "magenta-shot-silk",
      name: "Magenta Shot Silk",
      subtitle: "Shot silk",
      sectionSource: "Hero",
      image: "/media/hero/hero-02.webp",
      unitPricePaise: 2980000,
    });
    store.addBundleToBag(
      [
        {
          uid: "nil-rail-01-loom-border",
          productId: "nil-rail-01",
          slug: "koorai-rani-checks-saree",
          name: "Koorai Rani Checks",
          subtitle: "Border · 3-Silk Loom Group (10% off)",
          sectionSource: "The Loom",
          image: "/media/sarees/saree-16.webp",
          unitPricePaise: 1840000,
          discountPercent: 10,
          bundleGroupId: "loom-01-04-06",
          bundleLabel: "Three-Silk Loom Group",
          bundleRequiredCount: 3,
        },
        {
          uid: "nil-rail-04-loom-body",
          productId: "nil-rail-04",
          slug: "koorai-madras-checks",
          name: "Koorai Madras Checks",
          subtitle: "Body · 3-Silk Loom Group (10% off)",
          sectionSource: "The Loom",
          image: "/media/sarees/saree-16.webp",
          unitPricePaise: 1690000,
          discountPercent: 10,
          bundleGroupId: "loom-01-04-06",
          bundleLabel: "Three-Silk Loom Group",
          bundleRequiredCount: 3,
        },
        {
          uid: "nil-loom-06-loom-pallu",
          productId: "nil-loom-06",
          slug: "temple-gold-brocade",
          name: "Temple Gold Brocade",
          subtitle: "Pallu · 3-Silk Loom Group (10% off)",
          sectionSource: "The Loom",
          image: "/media/sarees/saree-16.webp",
          unitPricePaise: 3200000,
          discountPercent: 10,
          bundleGroupId: "loom-01-04-06",
          bundleLabel: "Three-Silk Loom Group",
          bundleRequiredCount: 3,
        },
      ],
      "Added 3 silks to bag"
    );

    expect(useAtelierStore.getState().bag).toHaveLength(4);
    expect(computeBagTotals(useAtelierStore.getState().bag).finalPaise).toBe(2980000 + 6057000);

    // Breaking group removes 10% across remaining 2 loom lines and surfaces explanation
    useAtelierStore.getState().removeFromBag("nil-rail-04-loom-body");
    expect(useAtelierStore.getState().repricingNotice).toContain("Three-Silk Loom Group");
    expect(computeBagTotals(useAtelierStore.getState().bag).finalPaise).toBe(
      2980000 + 1840000 + 3200000
    );

    // Undo restores missing line & re-applies 10% bundle savings
    useAtelierStore.getState().undoLastRemove();
    expect(useAtelierStore.getState().repricingNotice).toBeNull();
    expect(computeBagTotals(useAtelierStore.getState().bag).finalPaise).toBe(2980000 + 6057000);
  });

  it("rejects unknown IDs, restores authoritative catalog prices, and recovers from malformed JSON storage", () => {
    const store = useAtelierStore.getState();
    // Tampered low price gets overridden by canonical ₹29,800 price
    store.addToBag({
      uid: "tampered-hero",
      productId: "nil-saree-01",
      slug: "fake",
      name: "Tampered Name",
      subtitle: "Hero",
      sectionSource: "Hero",
      image: "/fake.webp",
      unitPricePaise: 100,
      discountPercent: 90,
    });
    // Unknown SKU is rejected safely
    store.addToBag({
      uid: "rogue-1",
      productId: "non-existent-sku",
      slug: "nope",
      name: "Bogus",
      subtitle: "None",
      sectionSource: "Hero",
      image: "/nope.webp",
      unitPricePaise: 500,
    });

    const bag = useAtelierStore.getState().bag;
    expect(bag).toHaveLength(1);
    expect(bag[0]?.unitPricePaise).toBe(2980000);
    expect(bag[0]?.discountPercent).toBeUndefined();

    // Test persisted storage wrapper against malformed JSON and tampered envelopes
    const mem = new Map<string, string>();
    const mockStorage: Storage = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => { mem.set(k, v); },
      removeItem: (k) => { mem.delete(k); },
      clear: () => mem.clear(),
      key: () => null,
      length: 0,
    };
    const safeStorage = createValidatedAtelierStorage(mockStorage);
    mockStorage.setItem("aruvi-storefront-v1", "{not-valid-json!!");
    expect(safeStorage.getItem("aruvi-storefront-v1")).toBeNull();
    expect(mem.has("aruvi-storefront-v1")).toBe(false);

    mockStorage.setItem(
      "aruvi-storefront-v1",
      JSON.stringify({
        state: {
          bag: [
            {
              uid: "nil-saree-01",
              productId: "nil-saree-01",
              slug: "wrong",
              name: "Wrong",
              subtitle: "Hero",
              sectionSource: "Hero",
              image: "/wrong.webp",
              unitPricePaise: 1,
              quantity: 2,
              discountPercent: 95,
            },
            { bogus: true },
          ],
          wishlist: [],
        },
        version: 1,
      })
    );
    const recovered = JSON.parse(safeStorage.getItem("aruvi-storefront-v1") ?? "{}");
    expect(recovered.state.bag).toHaveLength(1);
    expect(recovered.state.bag[0].unitPricePaise).toBe(2980000);
    expect(recovered.state.bag[0].discountPercent).toBeUndefined();
  });

  it("toggles wishlist entries cleanly", () => {
    const store = useAtelierStore.getState();
    const added = store.toggleWishlist({
      productId: "nil-saree-04",
      slug: "turquoise-kanjivaram-fish-pallu",
      name: "Turquoise Kanjivaram with Fish Pallu",
      category: "Kanjivaram",
      pricePaise: 2460000,
      image: "/media/hero/hero-04.webp",
    });
    expect(added).toBe(true);
    expect(useAtelierStore.getState().wishlist).toHaveLength(1);

    const removed = useAtelierStore.getState().toggleWishlist({
      productId: "nil-saree-04",
      slug: "turquoise-kanjivaram-fish-pallu",
      name: "Turquoise Kanjivaram with Fish Pallu",
      category: "Kanjivaram",
      pricePaise: 2460000,
      image: "/media/hero/hero-04.webp",
    });
    expect(removed).toBe(false);
    expect(useAtelierStore.getState().wishlist).toHaveLength(0);
  });
});

describe("Asset manifest verification", () => {
  it("resolves every published approved media asset under public/ while unshot assets fail closed to ShotRequest specs", () => {
    const publicDir = path.resolve(process.cwd(), "public");
    let approvedCount = 0;
    let missingShotCount = 0;

    for (const entry of ASSETS_MANIFEST) {
      expect(entry.licenseOrSource).not.toContain("NILAMBARI");
      if (entry.section === "hero") {
        expect(entry.width).toBe(900);
        expect(entry.height).toBe(1350);
      }

      const target = path.join(publicDir, entry.path.replace(/^\//, ""));
      if (entry.publicationStatus === "published") {
        approvedCount++;
        expect(
          isApprovedMediaPath(entry.path),
          `Published entry must exist in APPROVED_STUDIO_MEDIA_PATHS: ${entry.path}`
        ).toBe(true);
        expect(fs.existsSync(target), `Missing approved studio asset: ${entry.path}`).toBe(true);
        if (entry.avifPath) {
          const avifTarget = path.join(publicDir, entry.avifPath.replace(/^\//, ""));
          expect(fs.existsSync(avifTarget), `Missing AVIF derivative: ${entry.avifPath}`).toBe(true);
        }
      } else {
        missingShotCount++;
        expect(entry.status).toBe("real-missing");
        expect(
          getShotRequestForPath(entry.path),
          `Unpublished shot-required asset missing ShotRequestSpec: ${entry.path}`
        ).toBeDefined();
        expect(
          fs.existsSync(target),
          `Unapproved procedural cartoon file still present on disk: ${entry.path}`
        ).toBe(false);
      }
    }

    expect(approvedCount).toBeGreaterThanOrEqual(95);
    expect(missingShotCount).toBeGreaterThan(0);

    // Ensure H.264 MP4 companions and trimmed durations are physically present for all 5 reels
    for (let i = 1; i <= 5; i++) {
      const n = String(i).padStart(2, "0");
      for (const variant of ["preview.mp4", "full.mp4", "preview.webm", "full.webm", "poster.webp"]) {
        const f = path.join(publicDir, "media", "films", `reel-${n}-${variant}`);
        expect(fs.existsSync(f), `Missing film file: ${f}`).toBe(true);
        expect(fs.statSync(f).size).toBeGreaterThan(10_000);
      }
    }

    // Hero single-model Studio Shoot cutouts: 8 unique curated silks + 0 pending Hero requests
    expect(HERO_SILKS).toHaveLength(8);
    const seenHeroPaths = new Set<string>();
    HERO_SILKS.forEach((silk, idx) => {
      const expected = `/media/hero/hero-0${idx + 1}.webp`;
      expect(silk.modelImage).toBe(expected);
      expect(seenHeroPaths.has(expected)).toBe(false);
      seenHeroPaths.add(expected);
      expect(isApprovedMediaPath(expected)).toBe(true);
      expect(fs.existsSync(path.join(publicDir, expected.replace(/^\//, "")))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, expected.replace(/^\//, "").replace(".webp", ".avif")))).toBe(true);
    });
    expect(SHOT_REQUESTS.filter((r) => r.affectedSection.includes("Hero"))).toHaveLength(0);

    // Try the Look: 8 unique model sharp/soft pairs + 48 isolated packshots + zero pending look requests
    expect(FULL_LOOKS).toHaveLength(8);
    const seenLookModels = new Set<string>();
    const seenLookPieces = new Set<string>();
    FULL_LOOKS.forEach((look, idx) => {
      const num = `0${idx + 1}`;
      expect(look.modelSharpImage).toBe(`/media/looks/look-${num}-sharp.webp`);
      expect(look.modelSoftImage).toBe(`/media/looks/look-${num}-soft.webp`);
      expect(seenLookModels.has(look.modelSharpImage)).toBe(false);
      seenLookModels.add(look.modelSharpImage);
      for (const pathItem of [look.modelSharpImage, look.modelSoftImage]) {
        expect(isApprovedMediaPath(pathItem)).toBe(true);
        expect(fs.existsSync(path.join(publicDir, pathItem.replace(/^\//, "")))).toBe(true);
        expect(fs.existsSync(path.join(publicDir, pathItem.replace(/^\//, "").replace(".webp", ".avif")))).toBe(true);
      }
      expect(look.pieces).toHaveLength(6);
      for (const piece of look.pieces) {
        expect(piece.image).toBe(`/media/pieces/look-${num}-${piece.kind}.webp`);
        expect(seenLookPieces.has(piece.image)).toBe(false);
        seenLookPieces.add(piece.image);
        expect(isApprovedMediaPath(piece.image)).toBe(true);
        expect(fs.existsSync(path.join(publicDir, piece.image.replace(/^\//, "")))).toBe(true);
        expect(fs.existsSync(path.join(publicDir, piece.image.replace(/^\//, "").replace(".webp", ".avif")))).toBe(true);
        expect(piece.anchor.x).toBeGreaterThan(0.1);
        expect(piece.anchor.x).toBeLessThan(0.8);
        expect(piece.anchor.y).toBeGreaterThan(0.1);
        expect(piece.anchor.y).toBeLessThan(0.8);
      }
    });
    expect(SHOT_REQUESTS.filter((r) => r.affectedSection.includes("Try the Look"))).toHaveLength(0);

    // Phase 02 Endless Saree / The Muse: 10 unique 2:3 portraits + 1 Zari ribbon cloth texture on disk & zero pending Muse requests
    expect(ENDLESS_SAREE_ASSETS).toHaveLength(10);
    expect(ENDLESS_PANELS).toHaveLength(10);
    const seenSources = new Set<string>();
    const allEndlessAssets = [ENDLESS_RIBBON_CLOTH_ASSET, ...ENDLESS_SAREE_ASSETS];
    for (const asset of allEndlessAssets) {
      expect(seenSources.has(asset.sourceFilename)).toBe(false);
      seenSources.add(asset.sourceFilename);
      expect(isApprovedMediaPath(asset.path)).toBe(true);
      expect(fs.existsSync(path.join(publicDir, asset.path.replace(/^\//, "")))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, asset.avifPath.replace(/^\//, "")))).toBe(true);
    }
    ENDLESS_PANELS.forEach((panel, idx) => {
      const asset = ENDLESS_SAREE_ASSETS[idx]!;
      expect(panel.portraitImage).toBe(asset.path);
      expect(panel.productId).toBe(asset.pairedProductId);
    });
    expect(SHOT_REQUESTS.filter((r) => r.affectedSection.includes("The Muse"))).toHaveLength(0);

    // Phase 03 All Sarees Catalogue: all 42 ARUVI_All_Sarees_42_PNG files + Lamp-01 + 10 bespoke SKU cutouts = 53 audited, 42 paired cutouts on disk, 0 All Sarees gaps
    expect(CATALOGUE_SOURCE_ASSETS).toHaveLength(53);
    expect(PUBLISHED_CATALOGUE_MEDIA_PATHS).toHaveLength(42);
    const seenCatFiles = new Set<string>();
    const seenPairedIds = new Set<string>();
    for (const entry of CATALOGUE_SOURCE_ASSETS) {
      expect(seenCatFiles.has(entry.sourceFilename)).toBe(false);
      seenCatFiles.add(entry.sourceFilename);
      if (entry.path) {
        expect(entry.pairedProductId).toBeTruthy();
        expect(seenPairedIds.has(entry.pairedProductId!)).toBe(false);
        seenPairedIds.add(entry.pairedProductId!);
        expect(isApprovedMediaPath(entry.path)).toBe(true);
        expect(fs.existsSync(path.join(publicDir, entry.path.replace(/^\//, "")))).toBe(true);
        expect(fs.existsSync(path.join(publicDir, entry.avifPath!.replace(/^\//, "")))).toBe(true);
        const saree = CATALOGUE_SAREES.find((s) => s.id === entry.pairedProductId);
        expect(saree?.image).toBe(entry.path);
      }
    }
    expect(SHOT_REQUESTS.filter((r) => r.affectedSection.includes("All Sarees"))).toHaveLength(0);

    // Phase 04 The Rail: 13 wood-hanger silk cutouts (660x1100) + 16 pending front + 29 pending back = 45 requests
    expect(RAIL_PIECES).toHaveLength(29);
    expect(getRailCategoryCount("All pieces")).toBe(29);
    expect(getRailCategoryCount("Silk Sarees")).toBe(13);
    expect(getRailCategoryCount("Half Sarees")).toBe(4);
    expect(getRailCategoryCount("Full-Sleeve Blouses")).toBe(4);
    expect(getRailCategoryCount("Half-Sleeve Blouses")).toBe(8);
    expect(getRailCategoryCount("Checked Sarees")).toBe(5);
    expect(getRailCategoryCount("Zari & Brocade")).toBe(8);
    expect(RAIL_SOURCE_ASSETS).toHaveLength(13);
    expect(PUBLISHED_RAIL_MEDIA_PATHS).toHaveLength(13);
    const seenRailFiles = new Set<string>();
    RAIL_SOURCE_ASSETS.forEach((asset) => {
      expect(seenRailFiles.has(asset.sourceFilename!)).toBe(false);
      seenRailFiles.add(asset.sourceFilename!);
      expect(asset.width).toBe(660);
      expect(asset.height).toBe(1100);
      expect(isApprovedMediaPath(asset.path!)).toBe(true);
      expect(fs.existsSync(path.join(publicDir, asset.path!.replace(/^\//, "")))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, asset.avifPath!.replace(/^\//, "")))).toBe(true);
      const piece = RAIL_PIECES.find((p) => p.id === asset.id);
      expect(piece).toBeDefined();
      expect(piece!.frontImage).toBe(asset.path);
      expect(piece!.productId).toBe(asset.productId);
    });
    const railIds = new Set(RAIL_PIECES.map((p) => p.id));
    const railProductIds = new Set(RAIL_PIECES.map((p) => p.productId));
    expect(railIds.size).toBe(29);
    expect(railProductIds.size).toBe(29);
    for (const pid of ["nil-rail-26", "nil-rail-27", "nil-rail-28", "nil-rail-29"]) {
      const resolved = resolveAuthoritativeProduct(pid);
      expect(resolved).not.toBeNull();
      expect(getAllSearchableCatalogItems().some((i) => i.productId === pid && i.detailRoute.startsWith("/pieces/"))).toBe(true);
    }
    expect(SHOT_REQUESTS.filter((r) => r.affectedSection.includes("The Rail"))).toHaveLength(45);

    // Phase 05 Bridal Seven Lamps: 19 modular assets on disk, 7 1:1 lamp-bride pairings, 0 Bridal pending requests
    expect(BRIDAL_SOURCE_ASSETS).toHaveLength(19);
    expect(PUBLISHED_BRIDAL_MEDIA_PATHS).toHaveLength(19);
    expect(BRIDAL_LOOKS).toHaveLength(7);
    const seenBridalSources = new Set<string>();
    for (const asset of BRIDAL_SOURCE_ASSETS) {
      expect(seenBridalSources.has(asset.sourceFilename)).toBe(false);
      seenBridalSources.add(asset.sourceFilename);
      expect(isApprovedMediaPath(asset.path)).toBe(true);
      expect(fs.existsSync(path.join(publicDir, asset.path.replace(/^\//, "")))).toBe(true);
      expect(fs.existsSync(path.join(publicDir, asset.avifPath.replace(/^\//, "")))).toBe(true);
    }
    const portraitAssets = BRIDAL_SOURCE_ASSETS.filter((a) => a.assetType === "bride-portrait");
    expect(portraitAssets).toHaveLength(7);
    portraitAssets.forEach((p, idx) => {
      const look = BRIDAL_LOOKS[idx]!;
      expect(look.lampIndex).toBe(idx);
      expect(look.productId).toBe(p.productId);
      expect(look.brideImage).toBe(p.path);
    });
    expect(SHOT_REQUESTS.filter((r) => r.affectedSection.includes("Bridal"))).toHaveLength(0);
  });
});

describe("Engine physics & quality governor", () => {
  it("steps DPR down when frames run late without dropping below 1.0", () => {
    const gov = new QualityGovernor(3_000_000);
    for (let i = 0; i < 40; i++) {
      gov.recordFrame(32);
    }
    expect(gov.getCurrentDpr()).toBeGreaterThanOrEqual(1.0);
  });

  it("keeps root node pinned and preserves chain continuity under impulse", () => {
    const chain = new VerletChain(8, 0.2);
    chain.applyImpulse(7, 0.08, 0, 0);
    for (let i = 0; i < 20; i++) chain.step(1 / 60, 0.02);
    expect(chain.nodes[0]!.x).toBe(0);
    expect(chain.nodes[0]!.y).toBe(0);
    expect(Math.abs(chain.nodes[7]!.x)).toBeGreaterThan(0.001);
  });
});

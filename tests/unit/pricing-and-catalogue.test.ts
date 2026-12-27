import { describe, expect, it } from "vitest";
import { z } from "zod";
import { BRAND } from "@/config/brand";
import {
  BridalLookSchema,
  CatalogueSareeSchema,
  EndlessPanelSchema,
  FilmReelSchema,
  FullLookSchema,
  HeroSilkSchema,
  LoomSilkSchema,
  MoodRoomSchema,
  RailPieceSchema,
} from "@/content/schemas";
import { CATALOGUE_SAREES, filterCatalogueSarees, sortCatalogueSarees } from "@/content/catalogue";
import { HERO_SILKS } from "@/content/hero";
import { MOOD_ROOMS } from "@/content/moods";
import { FULL_LOOKS } from "@/content/fullLook";
import { ENDLESS_PANELS } from "@/content/endless";
import { RAIL_PIECES, getRailCategoryCount } from "@/content/rail";
import { FILM_REELS } from "@/content/films";
import { BRIDAL_LOOKS } from "@/content/bridal";
import { LOOM_SILKS } from "@/content/loom";
import {
  advanceLoomWeaveRows,
  createInitialWovenRows,
  summarizeWovenRows,
} from "@/sections/loom/loomEngine";
import {
  computeBagTotals,
  computeDiscount,
  computeLineTotalPaise,
  computeShippingPaise,
  formatINR,
  repriceGroupedBundles,
  rupeesToPaise,
} from "@/lib/pricing";

describe("Pricing utility (integer paise)", () => {
  it("formats whole and fractional rupees accurately in en-IN", () => {
    expect(formatINR(rupeesToPaise(29800))).toBe("₹29,800");
    expect(formatINR(5040000)).toBe("₹50,400");
    expect(formatINR(6057000)).toBe("₹60,570");
  });

  it("computes exact 10% bundle discount without floating point drift", () => {
    const res = computeDiscount(
      [2460000, 390000, 880000, 490000, 340000, 1040000],
      10
    );
    expect(res.subtotalPaise).toBe(5600000);
    expect(res.discountPaise).toBe(560000);
    expect(res.finalPaise).toBe(5040000);
  });

  it("computes loom 3-silk bundle discount cleanly", () => {
    const res = computeDiscount([1840000, 1690000, 3200000], 10);
    expect(res.subtotalPaise).toBe(6730000);
    expect(res.discountPaise).toBe(673000);
    expect(res.finalPaise).toBe(6057000);
  });

  it("aggregates bag line totals and discounts accurately", () => {
    const line = computeLineTotalPaise({
      unitPricePaise: 2980000,
      quantity: 2,
      discountPercent: 10,
    });
    expect(line.subtotalPaise).toBe(5960000);
    expect(line.discountPaise).toBe(596000);
    expect(line.finalPaise).toBe(5364000);

    const bagTotals = computeBagTotals([
      { unitPricePaise: 2980000, quantity: 1 },
      { unitPricePaise: 5600000, quantity: 1, discountPercent: 10 },
    ]);
    expect(bagTotals.subtotalPaise).toBe(8580000);
    expect(bagTotals.discountPaise).toBe(560000);
    expect(bagTotals.finalPaise).toBe(8020000);
  });

  it("removes bundle discount across a group when broken without affecting unrelated lines", () => {
    const completeGroup = [
      {
        uid: "a",
        unitPricePaise: 1840000,
        quantity: 1,
        discountPercent: 10,
        bundleGroupId: "loom-g1",
        bundleLabel: "Three-Silk Loom Group",
        bundleRequiredCount: 3,
      },
      {
        uid: "b",
        unitPricePaise: 1690000,
        quantity: 1,
        discountPercent: 10,
        bundleGroupId: "loom-g1",
        bundleLabel: "Three-Silk Loom Group",
        bundleRequiredCount: 3,
      },
      {
        uid: "c",
        unitPricePaise: 3200000,
        quantity: 1,
        discountPercent: 10,
        bundleGroupId: "loom-g1",
        bundleLabel: "Three-Silk Loom Group",
        bundleRequiredCount: 3,
      },
      {
        uid: "solo",
        unitPricePaise: 2980000,
        quantity: 1,
      },
    ];
    const validRes = repriceGroupedBundles(completeGroup, 10);
    expect(validRes.brokenBundleLabels).toEqual([]);
    expect(validRes.items[0]?.discountPercent).toBe(10);
    expect(validRes.items[3]?.discountPercent).toBeUndefined();

    // Remove one required member ("b") -> remaining "a" & "c" lose discount + report label
    const brokenRes = repriceGroupedBundles(
      validRes.items.filter((x) => x.uid !== "b"),
      10
    );
    expect(brokenRes.brokenBundleLabels).toEqual(["Three-Silk Loom Group"]);
    expect(brokenRes.items[0]?.discountPercent).toBeUndefined();
    expect(brokenRes.items[1]?.discountPercent).toBeUndefined();
    expect(brokenRes.items[2]?.discountPercent).toBeUndefined();
  });

  it("computes Indian PIN courier shipping thresholds in integer paise", () => {
    expect(computeShippingPaise(890000, "600004")).toBe(45000);
    expect(computeShippingPaise(1500000, "600004")).toBe(0);
    expect(computeShippingPaise(2980000, "400001")).toBe(0);
  });
});

describe("ARUVI content collections integrity", () => {
  it("contains exact expected counts across all 10 sections and passes strict Zod validation", () => {
    expect(() => z.array(HeroSilkSchema).parse(HERO_SILKS)).not.toThrow();
    expect(() => z.array(MoodRoomSchema).parse(MOOD_ROOMS)).not.toThrow();
    expect(() => z.array(FullLookSchema).parse(FULL_LOOKS)).not.toThrow();
    expect(() => z.array(EndlessPanelSchema).parse(ENDLESS_PANELS)).not.toThrow();
    expect(() => z.array(CatalogueSareeSchema).parse(CATALOGUE_SAREES)).not.toThrow();
    expect(() => z.array(RailPieceSchema).parse(RAIL_PIECES)).not.toThrow();
    expect(() => z.array(FilmReelSchema).parse(FILM_REELS)).not.toThrow();
    expect(() => z.array(BridalLookSchema).parse(BRIDAL_LOOKS)).not.toThrow();
    expect(() => z.array(LoomSilkSchema).parse(LOOM_SILKS)).not.toThrow();

    expect(HERO_SILKS).toHaveLength(8);
    expect(MOOD_ROOMS).toHaveLength(6);
    expect(FULL_LOOKS).toHaveLength(8);
    expect(ENDLESS_PANELS).toHaveLength(10);
    expect(CATALOGUE_SAREES).toHaveLength(42);
    expect(RAIL_PIECES).toHaveLength(29);
    expect(FILM_REELS).toHaveLength(5);
    expect(BRIDAL_LOOKS).toHaveLength(7);
    expect(LOOM_SILKS).toHaveLength(9);
  });

  it("has unique canonical catalogue IDs and slugs", () => {
    const ids = new Set(CATALOGUE_SAREES.map((s) => s.id));
    const slugs = new Set(CATALOGUE_SAREES.map((s) => s.slug));
    expect(ids.size).toBe(42);
    expect(slugs.size).toBe(42);
  });

  it("maintains editable ARUVI fixture brand identity separated from live merchant config", () => {
    expect(BRAND.name).toBe("ARUVI");
    expect(BRAND.isDemo).toBe(true);
    expect(BRAND.establishmentYear).toBeNull();
    expect(BRAND.establishmentText).toBeNull();
    expect(BRAND.verifiedOrigin).toBeNull();
    expect(HERO_SILKS[1]?.name).toBe("Magenta Shot Silk");
    expect(HERO_SILKS[1]?.pricePaise).toBe(2980000);
    expect(CATALOGUE_SAREES.some((s) => s.category === "Kanjivaram")).toBe(true);
    expect(CATALOGUE_SAREES.some((s) => s.category === "Banarasi & Paithani")).toBe(true);
  });

  it("applies blouse sizing (34-42) only where hasSizes is defined", () => {
    const pureSaree = RAIL_PIECES.find((p) => p.id === "rail-04");
    const blouse = RAIL_PIECES.find((p) => p.id === "rail-18");
    expect(pureSaree?.hasSizes).toBe(false);
    expect(pureSaree?.sizes).toBeUndefined();
    expect(blouse?.hasSizes).toBe(true);
    expect(blouse?.sizes).toEqual(["34", "36", "38", "40", "42"]);
  });

  it("matches exact overlapping Rail category counts", () => {
    expect(getRailCategoryCount("All pieces")).toBe(29);
    expect(getRailCategoryCount("Silk Sarees")).toBe(13);
    expect(getRailCategoryCount("Half Sarees")).toBe(4);
    expect(getRailCategoryCount("Full-Sleeve Blouses")).toBe(4);
    expect(getRailCategoryCount("Half-Sleeve Blouses")).toBe(8);
    expect(getRailCategoryCount("Checked Sarees")).toBe(5);
    expect(getRailCategoryCount("Zari & Brocade")).toBe(8);
  });

  it("filters catalogue accurately across category, colour, and price", () => {
    expect(filterCatalogueSarees("All", "All", "All")).toHaveLength(42);
    const bridalRed = filterCatalogueSarees("Bridal", "Red", "All");
    expect(bridalRed.length).toBeGreaterThan(0);
    expect(bridalRed.every((s) => s.category === "Bridal" && s.color === "Red")).toBe(true);
    const under15k = filterCatalogueSarees("All", "All", "under-15k");
    expect(under15k.every((s) => s.pricePaise < 1500000)).toBe(true);
    expect(filterCatalogueSarees("All", "All", "All", "Sandhanam")).toHaveLength(1);
    expect(filterCatalogueSarees("All", "All", "All", "nil-saree-11")).toHaveLength(1);
    const asc = sortCatalogueSarees(CATALOGUE_SAREES, "price-asc");
    expect(asc[0]!.pricePaise).toBeLessThanOrEqual(asc[1]!.pricePaise);
    const desc = sortCatalogueSarees(CATALOGUE_SAREES, "price-desc");
    expect(desc[0]!.pricePaise).toBeGreaterThanOrEqual(desc[1]!.pricePaise);
  });

  it("includes exact reference fixture SKUs cleanly without broken references", () => {
    expect(CATALOGUE_SAREES.find((s) => s.name === "Magenta Shot Silk")?.pricePaise).toBe(2980000);
    expect(CATALOGUE_SAREES.find((s) => s.name === "Maalai Marigold Linen")?.pricePaise).toBe(890000);
    expect(CATALOGUE_SAREES.find((s) => s.name === "Wine Georgette Flight")?.pricePaise).toBe(3480000);
    expect(CATALOGUE_SAREES.find((s) => s.name === "Arakku Nischayam Silk")?.pricePaise).toBe(3870000);
  });

  it("preserves historical woven rows when changing Loom silks mid-weave", () => {
    const rows = createInitialWovenRows();
    const borderA = LOOM_SILKS[0]!;
    const bodyOld = LOOM_SILKS[3]!;
    const bodyNew = LOOM_SILKS[1]!;
    const pallu = LOOM_SILKS[5]!;

    const step1 = advanceLoomWeaveRows({
      rows,
      wovenCount: rows.length,
      border: borderA,
      body: bodyOld,
      pallu,
      batchSize: 6,
    });
    const step2 = advanceLoomWeaveRows({
      rows: step1.rows,
      wovenCount: step1.nextCount,
      border: borderA,
      body: bodyNew,
      pallu,
      batchSize: 6,
    });

    const summary = summarizeWovenRows(step2.rows.slice(0, step2.nextCount));
    expect(summary).toContain(`${borderA.id}+${bodyOld.id}+${pallu.id}:74`);
    expect(summary).toContain(`|${borderA.id}+${bodyNew.id}+${pallu.id}:6`);
  });
});

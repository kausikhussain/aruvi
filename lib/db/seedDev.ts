import type { DatabaseSync } from "node:sqlite";
import { CATALOGUE_SAREES, SAREE_CATEGORIES } from "@/content/catalogue";
import { FULL_LOOKS } from "@/content/fullLook";
import { RAIL_PIECES } from "@/content/rail";
import { LOOM_SILKS } from "@/content/loom";

export interface SeedResult {
  readonly seededProducts: number;
  readonly seededVariants: number;
}

function resolveUniqueSeedSlug(
  db: DatabaseSync,
  preferredSlug: string,
  productId: string
): string {
  const row = db
    .prepare("SELECT id FROM products WHERE slug = ?")
    .get(preferredSlug) as { id: string } | undefined;
  if (!row || row.id === productId) return preferredSlug;
  return `${preferredSlug}--${productId}`;
}

/**
 * Populates dev/test SQLite fixtures strictly from validated local schemas.
 * Refuses execution in production builds unless explicit ALLOW_DEMO_SEED=1 is provided.
 */
export function seedDevCatalogFixtures(db: DatabaseSync): SeedResult {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "1") {
    throw new Error(
      "Refusing to seed demo fixtures into a production database without explicit ALLOW_DEMO_SEED=1."
    );
  }

  const now = new Date().toISOString();
  let seededProducts = 0;
  let seededVariants = 0;

  db.exec("BEGIN IMMEDIATE;");
  try {
    const upsertCat = db.prepare(
      `INSERT INTO categories (id, slug, name, sort_order)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, sort_order = excluded.sort_order`
    );

    const catEntries = [
      ...SAREE_CATEGORIES.filter((c) => c !== "All"),
      "Full Look Accessory",
      "Half Sarees",
      "Blouses",
      "Custom Loom Component",
    ];
    catEntries.forEach((name, idx) => {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      upsertCat.run(slug, slug, name, idx);
    });

    const upsertProd = db.prepare(
      `INSERT INTO products (
         id, slug, name, category_id, weave_label, description, color,
         price_paise, asset_rights_status, publication_status, is_demo_fixture,
         created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         category_id = excluded.category_id,
         price_paise = excluded.price_paise,
         updated_at = excluded.updated_at`
    );

    const deleteImages = db.prepare("DELETE FROM product_images WHERE product_id = ?");
    const insertImage = db.prepare(
      "INSERT INTO product_images (product_id, url, alt_text, view_type, sort_order) VALUES (?, ?, ?, ?, ?)"
    );
    const upsertVariant = db.prepare(
      `INSERT INTO product_variants (id, product_id, sku, size_label, stock_qty)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO NOTHING`
    );

    for (const s of CATALOGUE_SAREES) {
      const catId = s.category.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const assetStatus = s.id === "nil-saree-01" ? "generated-editorial" : "procedural-demo";
      upsertProd.run(
        s.id,
        s.slug,
        s.name,
        catId,
        s.weaveLabel,
        s.description,
        s.color,
        s.pricePaise,
        assetStatus,
        "published",
        now,
        now
      );
      deleteImages.run(s.id);
      insertImage.run(s.id, s.image, s.name, "front", 0);
      upsertVariant.run(`${s.id}:one-size`, s.id, `${s.id}-OS`, "one-size", s.stockCount ?? 3);
      seededProducts += 1;
      seededVariants += 1;
    }

    for (const r of RAIL_PIECES) {
      const existing = db.prepare("SELECT id FROM products WHERE id = ?").get(r.productId);
      if (existing) continue;
      const catId = r.hasSizes ? "blouses" : "half-sarees";
      upsertProd.run(
        r.productId,
        resolveUniqueSeedSlug(db, r.slug, r.productId),
        r.name,
        catId,
        r.kindLabel,
        r.kindLabel,
        "Multi",
        r.pricePaise,
        "procedural-demo",
        "published",
        now,
        now
      );
      deleteImages.run(r.productId);
      insertImage.run(r.productId, r.frontImage, `${r.name} front`, "front", 0);
      insertImage.run(r.productId, r.backImage, `${r.name} back`, "back", 1);
      const sizes = r.hasSizes && r.sizes?.length ? r.sizes : ["one-size"];
      for (const sz of sizes) {
        upsertVariant.run(`${r.productId}:${sz}`, r.productId, `${r.productId}-${sz}`, sz, 3);
        seededVariants += 1;
      }
      seededProducts += 1;
    }

    for (const silk of LOOM_SILKS) {
      const existing = db.prepare("SELECT id FROM products WHERE id = ?").get(silk.productId);
      if (existing) continue;
      upsertProd.run(
        silk.productId,
        resolveUniqueSeedSlug(db, silk.slug, silk.productId),
        silk.name,
        "custom-loom-component",
        silk.weaveTag,
        silk.weaveTag,
        "Gold",
        silk.pricePaise,
        "procedural-demo",
        "published",
        now,
        now
      );
      deleteImages.run(silk.productId);
      insertImage.run(silk.productId, "/media/sarees/saree-16.webp", silk.name, "front", 0);
      upsertVariant.run(`${silk.productId}:one-size`, silk.productId, `${silk.productId}-OS`, "one-size", 4);
      seededProducts += 1;
      seededVariants += 1;
    }

    for (const look of FULL_LOOKS) {
      for (const p of look.pieces) {
        const existing = db.prepare("SELECT id FROM products WHERE id = ?").get(p.id);
        if (existing) continue;
        upsertProd.run(
          p.id,
          resolveUniqueSeedSlug(db, `${look.id}-${p.id}`, p.id),
          p.name,
          "full-look-accessory",
          `${look.name} · ${p.kindLabel}`,
          `${look.subtitle} — ${p.name}`,
          "Multi",
          p.pricePaise,
          "procedural-demo",
          "published",
          now,
          now
        );
        deleteImages.run(p.id);
        insertImage.run(p.id, p.image, p.name, "front", 0);
        const sizes = p.kind === "blouse" ? ["34", "36", "38", "40", "42"] : ["one-size"];
      for (const sz of sizes) {
          upsertVariant.run(`${p.id}:${sz}`, p.id, `${p.id}-${sz}`, sz, 4);
          seededVariants += 1;
        }
        seededProducts += 1;
      }
    }

    const upsertZone = db.prepare(
      `INSERT INTO service_zones (
         pin_prefix, region_name, serviceable, standard_fee_paise, express_fee_paise, eta_label, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(pin_prefix) DO UPDATE SET
         region_name = excluded.region_name,
         serviceable = excluded.serviceable,
         standard_fee_paise = excluded.standard_fee_paise,
         express_fee_paise = excluded.express_fee_paise,
         eta_label = excluded.eta_label,
         updated_at = excluded.updated_at`
    );

    const devZones: readonly [string, string, number, number, number, string][] = [
      ["60", "Chennai & Tamil Nadu Metro", 1, 45_000, 65_000, "2–4 business days (dev fixture zone)"],
      ["56", "Bengaluru Urban", 1, 18_000, 40_000, "2–4 business days (dev fixture zone)"],
      ["40", "Mumbai & MMR", 1, 20_000, 45_000, "3–5 business days (dev fixture zone)"],
      ["11", "New Delhi NCR", 1, 20_000, 45_000, "3–5 business days (dev fixture zone)"],
      ["50", "Hyderabad Metro", 1, 18_000, 40_000, "2–4 business days (dev fixture zone)"],
      ["99", "Blocked Unserviceable Zone", 0, 0, 0, "Not serviceable"],
    ];

    for (const [prefix, region, ok, stdFee, expFee, eta] of devZones) {
      upsertZone.run(prefix, region, ok, stdFee, expFee, eta, now);
    }

    db.exec("COMMIT;");
    return { seededProducts, seededVariants };
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

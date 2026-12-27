#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const PUBLIC_MEDIA = path.join(ROOT, "public", "media");
const failures = [];

async function checkImage(relMediaPath, expectedW, expectedH, requireAlpha) {
  const fullPath = path.join(ROOT, "public", relMediaPath.replace(/^\//, ""));
  if (!fs.existsSync(fullPath)) {
    failures.push(`Missing webp asset: ${relMediaPath}`);
    return;
  }
  const avifPath = fullPath.replace(/\.webp$/, ".avif");
  if (!fs.existsSync(avifPath)) {
    failures.push(`Missing avif derivative: ${path.relative(ROOT, avifPath)}`);
  }
  const meta = await sharp(fullPath).metadata();
  if (meta.width !== expectedW || meta.height !== expectedH) {
    failures.push(
      `Dimension mismatch for ${relMediaPath}: got ${meta.width}x${meta.height}, expected ${expectedW}x${expectedH}`
    );
  }
  if (requireAlpha && !meta.hasAlpha) {
    failures.push(`Expected alpha channel missing on cutout ${relMediaPath}`);
  }
}

async function main() {
  // 1. Validate all 8 Hero cutouts
  for (let i = 1; i <= 8; i++) {
    await checkImage(`/media/hero/hero-0${i}.webp`, 900, 1350, true);
  }

  // 2. Validate all 6 Six Moods lifestyle editorial plates
  for (let i = 1; i <= 6; i++) {
    await checkImage(`/media/moods/mood-0${i}.webp`, 1200, 1800, false);
  }

  // 3. Validate all 8 Try the Look sharp/soft models & 48 isolated pieces
  const pieceKinds = ["saree", "blouse", "choker", "earrings", "bangles", "belt"];
  for (let i = 1; i <= 8; i++) {
    await checkImage(`/media/looks/look-0${i}-sharp.webp`, 700, 1100, true);
    await checkImage(`/media/looks/look-0${i}-soft.webp`, 700, 1100, true);
    for (const kind of pieceKinds) {
      const w = kind === "belt" ? 700 : 560;
      const h = kind === "belt" ? 260 : 560;
      await checkImage(`/media/pieces/look-0${i}-${kind}.webp`, w, h, true);
    }
  }

  // 4. Reject any absolute Windows source paths (E:\...) in runtime app code
  const codeDirs = ["app", "components", "sections", "content", "store", "config", "lib"];
  for (const dir of codeDirs) {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) continue;
    for (const entry of fs.readdirSync(abs, { recursive: true })) {
      const full = path.join(abs, entry);
      if (fs.statSync(full).isDirectory() || !/\.(ts|tsx|js|jsx|css)$/.test(full)) continue;
      const src = fs.readFileSync(full, "utf8");
      if (/E:\\\\?Saree/i.test(src)) {
        failures.push(`Absolute Windows path leaked in code: ${path.relative(ROOT, full)}`);
      }
    }
  }

  if (failures.length > 0) {
    console.error("Phase 01 asset validation FAILED:");
    for (const err of failures) console.error(` - ${err}`);
    process.exit(1);
  }

  const totalChecked = 8 + 6 + 16 + 48;
  console.log(
    `Phase 01 asset validation PASSED (${totalChecked} primary WebP + AVIF pairs checked under ${path.relative(ROOT, PUBLIC_MEDIA)}; 0 broken paths or leaked Windows dirs).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const failures = [];

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".tmp") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

// 1. Ensure screenshots & notes never leaked into public/
const publicFiles = walkFiles(path.join(ROOT, "public")).map((f) =>
  path.relative(ROOT, f).replace(/\\/g, "/")
);
for (const pf of publicFiles) {
  if (
    pf.includes("screenshots/") ||
    /(?:01-hero|02-logo-silk|03-six-moods|15-phone|16-phone)/.test(pf) ||
    /(?:how-we-made|prompts|pseudocode)\.md$/.test(pf)
  ) {
    failures.push(`Reference asset leaked into public build directory: ${pf}`);
  }
}

// 1b. Enforce strictly studio-approved photography in public/media/ (zero leftover cartoon drawings)
const shotReqSrc = fs.readFileSync(path.join(ROOT, "content", "shotRequests.ts"), "utf8");
const approvedBlock = shotReqSrc.split("APPROVED_STUDIO_MEDIA_PATHS")[1] ?? "";
const approvedMatches = [...approvedBlock.matchAll(/"(\/media\/[^"]+)"/g)].map((m) => m[1]);
if (approvedBlock.includes("...PUBLISHED_CATALOGUE_MEDIA_PATHS")) {
  const catAssetsSrc = fs.readFileSync(path.join(ROOT, "content", "catalogueAssets.ts"), "utf8");
  const catMatches = [
    ...catAssetsSrc.matchAll(
      /mappingStatus:\s*"(?:verified|ambiguous)"[^}]*?path:\s*"(\/media\/sarees\/[^"]+\.webp)"/g
    ),
  ].map((m) => m[1]);
  approvedMatches.push(...catMatches);
}
if (approvedBlock.includes("...PUBLISHED_RAIL_MEDIA_PATHS")) {
  const railAssetsSrc = fs.readFileSync(path.join(ROOT, "content", "railAssets.ts"), "utf8");
  const railMatches = [
    ...railAssetsSrc.matchAll(
      /mappingStatus:\s*"verified"[^}]*?path:\s*"(\/media\/rail\/[^"]+\.webp)"/g
    ),
  ].map((m) => m[1]);
  approvedMatches.push(...railMatches);
}
if (approvedBlock.includes("...PUBLISHED_BRIDAL_MEDIA_PATHS")) {
  const bridalAssetsSrc = fs.readFileSync(path.join(ROOT, "content", "bridalAssets.ts"), "utf8");
  for (const blockMatch of bridalAssetsSrc.matchAll(/\{[^}]*mappingStatus:\s*"verified"[^}]*\}/g)) {
    const pathMatch = blockMatch[0].match(/path:\s*"(\/media\/bridal\/[^"]+\.webp)"/);
    if (pathMatch) approvedMatches.push(pathMatch[1]);
  }
}
const approvedMediaRelSet = new Set();
for (const mPath of approvedMatches) {
  const rel = `public${mPath}`;
  approvedMediaRelSet.add(rel);
  approvedMediaRelSet.add(rel.replace(/\.webp$/, ".avif"));
}
for (const pf of publicFiles) {
  if (!pf.startsWith("public/media/")) continue;
  if (pf.startsWith("public/media/raw/")) continue;
  if (!approvedMediaRelSet.has(pf)) {
    failures.push(`Unapproved or retired cartoon asset present under public/media: ${pf}`);
  }
}

// 2. Scan UI/app/content source directories for hardcoded demo PII or test-adapter leakage
const clientSourceDirs = ["app", "components", "sections", "content", "store", "config"];
const forbiddenLiterals = ["Meenakshi Sundaram", "aruvi-local-test-adapter-hmac"];
for (const d of clientSourceDirs) {
  for (const file of walkFiles(path.join(ROOT, d))) {
    if (!/\.(ts|tsx|js|jsx|css)$/.test(file)) continue;
    const content = fs.readFileSync(file, "utf8");
    for (const needle of forbiddenLiterals) {
      if (content.includes(needle)) {
        failures.push(`Forbidden literal "${needle}" found in ${path.relative(ROOT, file)}`);
      }
    }
    if (
      (d === "components" || d === "sections" || d === "store") &&
      content.includes("seedDevCatalogFixtures")
    ) {
      failures.push(`Dev seed function imported into UI layer: ${path.relative(ROOT, file)}`);
    }
  }
}

// 3. Inspect built client chunks if .next exists (no HMAC test secrets or sample PII in client bundle)
const nextStaticChunks = path.join(ROOT, ".next", "static", "chunks");
if (fs.existsSync(nextStaticChunks)) {
  for (const chunk of walkFiles(nextStaticChunks)) {
    if (!chunk.endsWith(".js")) continue;
    const raw = fs.readFileSync(chunk, "utf8");
    for (const needle of ["aruvi-local-test-adapter-hmac", "Meenakshi Sundaram", "ADMIN_PASSCODE"]) {
      if (raw.includes(needle)) {
        failures.push(`Secret or fixture string "${needle}" surfaced in client bundle ${path.basename(chunk)}`);
      }
    }
  }
}

// 4. Reject test payment adapter configuration when targeting production live release
if (
  process.env.NODE_ENV === "production" &&
  (process.env.COMMERCE_MODE === "test-adapter" || process.env.ENABLE_TEST_PAYMENT_ADAPTER === "1")
) {
  failures.push("Refusing live production release with COMMERCE_MODE=test-adapter or ENABLE_TEST_PAYMENT_ADAPTER=1.");
}

if (failures.length > 0) {
  console.error("Release hygiene check FAILED:");
  for (const f of failures) console.error(` - ${f}`);
  process.exit(1);
}

console.log(
  `Release hygiene check PASSED (${publicFiles.length} public assets scanned; zero test leaks or PII fixtures).`
);

/**
 * ARUVI Media Optimizer & WebM Video Encoder
 * - Converts raw RGBA PNGs in public/media/raw/ into responsive WebP + AVIF
 * - Generates pre-blurred distant model copies (look-XX-soft.webp) for zero live CSS blur
 * - Encodes 5 real 9:16 VP9 WebM preview & full motion reels using Playwright's ffmpeg + Sharp
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";

const ROOT = process.cwd();
const RAW_DIR = path.join(ROOT, "public", "media", "raw");
const MEDIA_DIR = path.join(ROOT, "public", "media");

function findFfmpeg() {
  const localAppData = process.env.LOCALAPPDATA || "";
  const playwrightDir = path.join(localAppData, "ms-playwright");
  if (fs.existsSync(playwrightDir)) {
    const dirs = fs.readdirSync(playwrightDir).filter((d) => d.startsWith("ffmpeg-")).sort().reverse();
    for (const d of dirs) {
      const exe = path.join(playwrightDir, d, "ffmpeg-win64.exe");
      if (fs.existsSync(exe)) return exe;
    }
  }
  return "ffmpeg";
}

function walkPngs(dir, rel = "") {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results = [];
  for (const e of entries) {
    const nextRel = rel ? path.join(rel, e.name) : e.name;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      results.push(...walkPngs(full, nextRel));
    } else if (e.name.endsWith(".png")) {
      results.push({ full, rel: nextRel });
    }
  }
  return results;
}

async function processImages() {
  const pngs = walkPngs(RAW_DIR);
  console.log(`Optimizing ${pngs.length} PNG masters to WebP & AVIF...`);

  for (const item of pngs) {
    const outWebp = path.join(MEDIA_DIR, item.rel.replace(/\.png$/, ".webp"));
    const outAvif = path.join(MEDIA_DIR, item.rel.replace(/\.png$/, ".avif"));
    fs.mkdirSync(path.dirname(outWebp), { recursive: true });

    const img = sharp(item.full);
    const isTexture = item.rel.startsWith("textures");

    await img
      .clone()
      .webp({ quality: isTexture ? 90 : 84, alphaQuality: 92, effort: 4 })
      .toFile(outWebp);

    await img
      .clone()
      .avif({ quality: isTexture ? 74 : 62, effort: 4 })
      .toFile(outAvif);

    if (item.rel.includes("-sharp.png")) {
      const softWebp = outWebp.replace("-sharp.webp", "-soft.webp");
      const softAvif = outAvif.replace("-sharp.avif", "-soft.avif");
      await img.clone().blur(9).webp({ quality: 76, alphaQuality: 84 }).toFile(softWebp);
      await img.clone().blur(9).avif({ quality: 54 }).toFile(softAvif);
    }
  }

  // Open Graph social card (1200x630)
  const heroMaster = path.join(RAW_DIR, "hero", "hero-02.png");
  if (fs.existsSync(heroMaster)) {
    await sharp({
      create: {
        width: 1200,
        height: 630,
        channels: 4,
        background: { r: 108, g: 18, b: 68, alpha: 1 },
      },
    })
      .composite([
        {
          input: await sharp(heroMaster).resize({ height: 610 }).toBuffer(),
          left: 720,
          top: 20,
        },
        {
          input: Buffer.from(`
            <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#e2b65c"/>
                  <stop offset="100%" stop-color="#b8862f"/>
                </linearGradient>
              </defs>
              <rect x="64" y="64" width="120" height="4" fill="#e2b65c"/>
              <text x="64" y="130" fill="#f7e8c6" font-family="sans-serif" font-size="24" font-weight="600" letter-spacing="4">ARUVI · DIGITAL SILK ATELIER</text>
              <text x="64" y="290" fill="url(#g)" font-family="sans-serif" font-size="88" font-weight="800">Silk for the</text>
              <text x="64" y="388" fill="url(#g)" font-family="sans-serif" font-size="88" font-weight="800">woven divine.</text>
              <text x="64" y="480" fill="#f7efe3" font-family="sans-serif" font-size="24">Demo brand · Concept showcase</text>
            </svg>
          `),
          left: 0,
          top: 0,
        },
      ])
      .png()
      .toFile(path.join(MEDIA_DIR, "og-image.png"));
  }
}

async function encodeMotionWebm(ffmpeg, posterRaw, outPath, w, h, framesCount, fps) {
  const frameChunks = [];
  const meta = await sharp(posterRaw).metadata();
  const baseW = meta.width || 720;
  const baseH = meta.height || 1280;

  for (let f = 0; f < framesCount; f++) {
    const t = f / Math.max(1, framesCount - 1);
    const zoom = 1 + t * 0.1;
    const cropW = Math.floor(baseW / zoom);
    const cropH = Math.floor(baseH / zoom);
    const left = Math.max(0, Math.floor((baseW - cropW) * (0.45 + 0.1 * Math.sin(t * Math.PI))));
    const top = Math.max(0, Math.floor((baseH - cropH) * (0.3 + 0.25 * t)));
    const buf = await sharp(posterRaw)
      .extract({ left, top, width: cropW, height: cropH })
      .resize(w, h)
      .jpeg({ quality: 90 })
      .toBuffer();
    frameChunks.push(buf);
  }

  const res = spawnSync(
    ffmpeg,
    [
      "-y",
      "-f",
      "image2pipe",
      "-vcodec",
      "mjpeg",
      "-framerate",
      String(fps),
      "-i",
      "pipe:0",
      "-c:v",
      "libvpx-vp9",
      "-b:v",
      "280k",
      "-deadline",
      "realtime",
      "-cpu-used",
      "6",
      "-pix_fmt",
      "yuv420p",
      "-f",
      "webm",
      outPath,
    ],
    { input: Buffer.concat(frameChunks), maxBuffer: 64 * 1024 * 1024 }
  );

  if (res.status !== 0) {
    throw new Error(`ffmpeg failed for ${outPath}: ${res.stderr?.toString()}`);
  }
}

async function encodeVideos() {
  const ffmpeg = findFfmpeg();
  const filmsDir = path.join(MEDIA_DIR, "films");
  fs.mkdirSync(filmsDir, { recursive: true });

  for (let i = 1; i <= 5; i++) {
    const num = `0${i}`;
    const posterRaw = path.join(RAW_DIR, "films", `reel-${num}-poster.png`);
    if (!fs.existsSync(posterRaw)) continue;

    console.log(`Encoding preview & full WebM for Reel ${num}...`);
    await encodeMotionWebm(
      ffmpeg,
      posterRaw,
      path.join(filmsDir, `reel-${num}-preview.webm`),
      360,
      640,
      36,
      15
    );
    await encodeMotionWebm(
      ffmpeg,
      posterRaw,
      path.join(filmsDir, `reel-${num}-full.webm`),
      540,
      960,
      60,
      18
    );
  }
}

const videosOnly = process.argv.includes("--videos-only");
if (!videosOnly) {
  await processImages();
}
await encodeVideos();
console.log("Media optimization & WebM film encoding complete.");

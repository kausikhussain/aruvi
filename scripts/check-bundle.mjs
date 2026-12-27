import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const html = fs.readFileSync(path.join(".next", "server", "app", "index.html"), "utf8");
const scripts = [...new Set([...html.matchAll(/\/_next\/static\/chunks\/([^"<>]+\.js)/g)].map((m) => m[1]))];
let sum = 0;
const hints = [
  "react-dom",
  "three",
  "zod",
  "zustand",
  "gsap",
  "HeroSection",
  "FullLookSection",
  "CatalogueSection",
  "BridalCorridorSection",
  "LoomSection",
  "SixMoodsSection",
  "EndlessSareeSection",
  "RailSection",
  "FilmsSection",
  "FooterSection",
  "OpeningCurtain",
  "FloatingMenu",
  "JellyRibbon",
];
for (const s of scripts) {
  const p = path.join(".next", "static", "chunks", s);
  if (fs.existsSync(p)) {
    const raw = fs.readFileSync(p);
    const kb = zlib.gzipSync(raw).length / 1024;
    sum += kb;
    const text = raw.toString("utf8");
    const matched = hints.filter((h) => text.includes(h));
    console.log(`${s}: ${kb.toFixed(1)} KB gzip (${matched.join(", ") || "runtime/core"})`);
  }
}
console.log(`Initial HTML JS total gzip: ${sum.toFixed(1)} KB`);

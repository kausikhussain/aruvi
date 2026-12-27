"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { BRAND } from "@/config/brand";
import { FloatingMenu } from "@/components/FloatingMenu";
import { OpeningCurtain } from "@/components/OpeningCurtain";
import { HeroSection } from "@/sections/hero/HeroSection";
import { useAtelierStore } from "@/store/atelierStore";

const SharedStageCanvas = dynamic(
  () => import("@/components/SharedStageCanvas").then((m) => m.SharedStageCanvas),
  { ssr: false }
);

const SixMoodsSection = dynamic(
  () => import("@/sections/moods/SixMoodsSection").then((m) => m.SixMoodsSection),
  { loading: () => <div style={{ height: "var(--section-h)" }} className="bg-white" /> }
);
const FullLookSection = dynamic(
  () => import("@/sections/full-look/FullLookSection").then((m) => m.FullLookSection),
  { loading: () => <div style={{ height: "var(--section-h)" }} className="bg-white" /> }
);
const EndlessSareeSection = dynamic(
  () => import("@/sections/endless/EndlessSareeSection").then((m) => m.EndlessSareeSection),
  { loading: () => <div style={{ height: "var(--section-h)" }} className="bg-[#170c0a]" /> }
);
const CatalogueSection = dynamic(
  () => import("@/sections/catalogue/CatalogueSection").then((m) => m.CatalogueSection),
  { loading: () => <div style={{ height: "var(--section-h)" }} className="bg-white" /> }
);
const RailSection = dynamic(
  () => import("@/sections/rail/RailSection").then((m) => m.RailSection),
  { loading: () => <div style={{ height: "var(--section-h)" }} className="bg-white" /> }
);
const FilmsSection = dynamic(
  () => import("@/sections/films/FilmsSection").then((m) => m.FilmsSection),
  { loading: () => <div style={{ height: "var(--section-h)" }} className="bg-white" /> }
);
const BridalCorridorSection = dynamic(
  () => import("@/sections/bridal/BridalCorridorSection").then((m) => m.BridalCorridorSection),
  { loading: () => <div style={{ height: "var(--section-h)" }} className="bg-[#120907]" /> }
);
const LoomSection = dynamic(
  () => import("@/sections/loom/LoomSection").then((m) => m.LoomSection),
  { loading: () => <div style={{ height: "var(--section-h)" }} className="bg-white" /> }
);
const FooterSection = dynamic(
  () => import("@/sections/footer/FooterSection").then((m) => m.FooterSection),
  { loading: () => <div style={{ minHeight: "var(--section-h)" }} className="bg-[#2c050c]" /> }
);

const TRACKED_IDS = BRAND.navLinks.map((l) => l.id);

export function AtelierPageShell() {
  const crestTargetRef = useRef<HTMLDivElement>(null);
  const setActiveSection = useAtelierStore((s) => s.setActiveSection);
  const lastOrigin = useAtelierStore((s) => s.lastOrigin);
  const saveOriginState = useAtelierStore((s) => s.saveOriginState);
  const setHeroSilkIndex = useAtelierStore((s) => s.setHeroSilkIndex);
  const setCatalogueCenterIndex = useAtelierStore((s) => s.setCatalogueCenterIndex);
  const setCatalogueFilter = useAtelierStore((s) => s.setCatalogueFilter);
  const [heroReady, setHeroReady] = useState(false);

  // Ensure visiting root "/" (with no hash and no subpage return origin) always begins at the top hero
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!window.location.hash && !useAtelierStore.getState().lastOrigin) {
      if ("scrollRestoration" in window.history) {
        window.history.scrollRestoration = "manual";
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, []);

  // Restore originating section scroll & selection when returning from /sarees/[slug]
  useEffect(() => {
    if (!lastOrigin) return;
    if (lastOrigin.catalogueFilter) {
      setCatalogueFilter(lastOrigin.catalogueFilter);
    }
    if (typeof lastOrigin.catalogueIndex === "number") {
      setCatalogueCenterIndex(lastOrigin.catalogueIndex);
    }
    if (typeof lastOrigin.heroSilkIndex === "number") {
      setHeroSilkIndex(lastOrigin.heroSilkIndex);
    }
    const targetY = lastOrigin.scrollY;
    const targetId = lastOrigin.sectionId;
    saveOriginState(null);
    window.requestAnimationFrame(() => {
      if (targetY > 0) {
        window.scrollTo({ top: targetY, behavior: "auto" });
      } else if (targetId) {
        document.getElementById(targetId)?.scrollIntoView({ behavior: "auto" });
      }
    });
  }, [
    lastOrigin,
    saveOriginState,
    setCatalogueCenterIndex,
    setCatalogueFilter,
    setHeroSilkIndex,
  ]);

  // Sync active section indicator with section centered in viewport
  useEffect(() => {
    const elements = TRACKED_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (elements.length === 0) return;

    const obs = new IntersectionObserver(
      (entries) => {
        let bestId: string | null = null;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestId = entry.target.id;
          }
        }
        if (bestId) {
          setActiveSection(bestId);
        }
      },
      { threshold: [0.25, 0.55] }
    );

    for (const el of elements) obs.observe(el);
    return () => obs.disconnect();
  }, [setActiveSection]);

  return (
    <div className="relative w-full">
      <SharedStageCanvas />

      <OpeningCurtain
        crestTargetRef={crestTargetRef}
        onComplete={() => setHeroReady(true)}
      />

      <FloatingMenu crestTargetRef={crestTargetRef} />

      <main id="main-content" data-hero-ready={heroReady ? "true" : "false"}>
        <HeroSection onHeroReady={() => setHeroReady(true)} />
        <div id="moods"><SixMoodsSection /></div>
        <div id="full-look"><FullLookSection /></div>
        <div id="endless"><EndlessSareeSection /></div>
        <div id="catalogue"><CatalogueSection /></div>
        <div id="rail"><RailSection /></div>
        <div id="films"><FilmsSection /></div>
        <div id="bridal"><BridalCorridorSection /></div>
        <div id="loom"><LoomSection /></div>
      </main>

      <div id="footer"><FooterSection /></div>
    </div>
  );
}

import { BRAND } from "@/config/brand";
import { AtelierPageShell } from "@/components/AtelierPageShell";

export default function HomePage() {
  return (
    <>
      <AtelierPageShell />
      {/* Server-rendered semantic overview for search engines and non-JS crawlers */}
      <noscript>
        <section aria-label={BRAND.name}>
          <h2>{BRAND.sectionCopy.moods.title} {BRAND.sectionCopy.moods.lead}</h2>
          <p>{BRAND.sectionCopy.moods.note}</p>
          <h2>{BRAND.sectionCopy.fullLook.title} {BRAND.sectionCopy.fullLook.lead}</h2>
          <h2>{BRAND.sectionCopy.endless.title} {BRAND.sectionCopy.endless.lead}</h2>
          <h2>{BRAND.sectionCopy.catalogue.title} {BRAND.sectionCopy.catalogue.lead}</h2>
          <h2>{BRAND.sectionCopy.rail.title} {BRAND.sectionCopy.rail.lead}</h2>
          <h2>{BRAND.sectionCopy.films.title} {BRAND.sectionCopy.films.lead}</h2>
          <h2>{BRAND.sectionCopy.bridal.title} {BRAND.sectionCopy.bridal.lead}</h2>
          <h2>{BRAND.sectionCopy.loom.title} {BRAND.sectionCopy.loom.lead}</h2>
          <p>{BRAND.copyrightLine}</p>
        </section>
      </noscript>
    </>
  );
}

import Link from "next/link";
import { BRAND } from "@/config/brand";
import { APPROVED_MERCHANT_CONFIG } from "@/content/merchant";
import { SubpageLayout } from "@/components/SubpageLayout";

export const metadata = {
  title: "Visit the Store",
  description: "Explore the ARUVI digital silk atelier story and store details.",
};

export default function VisitStorePage() {
  return (
    <SubpageLayout eyebrow="The House" title="Visit the Atelier">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <section id="story" className="rounded-3xl bg-white p-6 md:p-8 border border-[#15110d]/10 space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-[#b8862f]">
            Our Story
          </span>
          <h2 className="text-2xl font-extrabold">One material: silk.</h2>
          <p className="text-sm leading-relaxed text-[#6f685f]">
            {BRAND.name} presents two-thread warp and weft reflections, width-preserving curtains, swaying
            garments along an angled brass rail, and an interactive wooden loom where every woven row
            retains its constituent silk memory.
          </p>
        </section>

        <section id="craft" className="rounded-3xl bg-white p-6 md:p-8 border border-[#15110d]/10 space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-[#b8862f]">
            {APPROVED_MERCHANT_CONFIG.hasPhysicalStore ? "Showroom Address" : "Store Status"}
          </span>
          <h2 className="text-2xl font-extrabold">
            {APPROVED_MERCHANT_CONFIG.hasPhysicalStore ? "Atelier Showroom" : "Digital Showroom Notice"}
          </h2>
          {APPROVED_MERCHANT_CONFIG.hasPhysicalStore &&
          APPROVED_MERCHANT_CONFIG.storeAddressLines.length > 0 ? (
            <div className="text-sm leading-relaxed text-[#6f685f] space-y-1">
              {APPROVED_MERCHANT_CONFIG.storeAddressLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
              <p className="pt-1 font-semibold text-[#15110d]">
                Hours: {APPROVED_MERCHANT_CONFIG.storeHours}
              </p>
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-[#6f685f]">
              {BRAND.demoDisclosure}. No verified physical showroom address or branch coordinates are
              configured in this environment.
            </p>
          )}
          <div className="pt-2 flex flex-wrap gap-3">
            <Link href="/catalogue" className="pill-btn pill-btn--kumkum text-xs">
              <span>Browse All Sarees</span>
              <span className="pill-btn__circle">→</span>
            </Link>
            <Link href="/#loom" className="pill-btn pill-btn--paper text-xs">
              <span>Open The Loom</span>
            </Link>
          </div>
        </section>
      </div>
    </SubpageLayout>
  );
}

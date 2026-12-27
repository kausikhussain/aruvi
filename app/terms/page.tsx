import Link from "next/link";
import { BRAND } from "@/config/brand";
import { SubpageLayout } from "@/components/SubpageLayout";

export const metadata = {
  title: "Terms & Conditions",
  description: "Concept demonstration terms for ARUVI.",
};

export default function TermsPage() {
  return (
    <SubpageLayout eyebrow="Legal" title="Terms & Conditions">
      <div className="rounded-3xl bg-white p-6 md:p-8 border border-[#15110d]/10 space-y-4 max-w-2xl">
        <p className="text-sm leading-relaxed text-[#6f685f]">
          {BRAND.name} is an interactive design and engineering showcase ({BRAND.demoDisclosure}).
          All product names, weave notes, and prices shown are fictional demonstration figures created for interface testing.
        </p>
        <Link href="/" className="pill-btn pill-btn--paper">
          <span>Back to Atelier</span>
          <span className="pill-btn__circle">→</span>
        </Link>
      </div>
    </SubpageLayout>
  );
}

import Link from "next/link";
import { BRAND } from "@/config/brand";
import { SubpageLayout } from "@/components/SubpageLayout";
import { CatalogueDirectoryClient } from "@/components/CatalogueDirectoryClient";

export const metadata = {
  title: "All Sarees & Textiles Directory",
  description: `Direct searchable catalogue for all ${BRAND.name} demonstration weaves, half sarees, and blouses.`,
};

export default function CatalogueDirectoryPage() {
  return (
    <SubpageLayout
      eyebrow="Direct Catalogue"
      title="Every Weave, Searchable."
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-2xl text-sm leading-relaxed text-[#6f685f]">
            Browse and filter all sarees, half sarees, and blouses directly without stepping through the interactive editorial scenes.{" "}
            <span className="font-medium text-[#15110d]">{BRAND.demoDisclosure}.</span>
          </p>
          <Link href="/checkout" className="pill-btn pill-btn--kumkum text-xs">
            <span>Go to Checkout</span>
            <span className="pill-btn__circle">→</span>
          </Link>
        </div>

        <CatalogueDirectoryClient />
      </div>
    </SubpageLayout>
  );
}

import Link from "next/link";
import { BRAND } from "@/config/brand";
import { SubpageLayout } from "@/components/SubpageLayout";

export const metadata = {
  title: "Privacy Policy",
  description: "Privacy notice for the ARUVI concept showcase.",
};

export default function PrivacyPage() {
  return (
    <SubpageLayout eyebrow="Legal" title="Privacy Policy">
      <div className="rounded-3xl bg-white p-6 md:p-8 border border-[#15110d]/10 space-y-4 max-w-2xl">
        <p className="text-sm leading-relaxed text-[#6f685f]">
          Bag and wishlist state are stored strictly in your browser&apos;s local storage under versioned key{" "}
          <code>aruvi-storefront-v1</code> so selections survive reloads. When no external newsletter provider is
          configured, submitted emails are validated and never transmitted or stored.
        </p>
        <p className="text-xs text-[#6f685f]">{BRAND.demoDisclosure}.</p>
        <Link href="/" className="pill-btn pill-btn--paper">
          <span>Back to Atelier</span>
          <span className="pill-btn__circle">→</span>
        </Link>
      </div>
    </SubpageLayout>
  );
}

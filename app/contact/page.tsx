import Link from "next/link";
import { BRAND } from "@/config/brand";
import { SubpageLayout } from "@/components/SubpageLayout";
import { ContactEnquiryClient } from "@/components/ContactEnquiryClient";

export const metadata = {
  title: "Contact Us",
  description: "Atelier enquiry submission and store information for ARUVI.",
};

export default function ContactPage() {
  const hasWhatsapp = Boolean(BRAND.commerce.whatsappNumber);
  return (
    <SubpageLayout eyebrow="Support" title="Contact & Enquiries">
      <div className="space-y-6">
        <div className="rounded-3xl bg-white p-6 md:p-8 border border-[#15110d]/10 space-y-4 max-w-2xl">
          <p className="text-base leading-relaxed text-[#15110d]">
            {BRAND.name} ({BRAND.demoDisclosure}).
          </p>
          <p className="text-sm text-[#6f685f]">
            {hasWhatsapp
              ? "WhatsApp enquiry mode is active via configuration. Opening checkout from the bag drawer builds an itemized message."
              : "WhatsApp direct line (NEXT_PUBLIC_WHATSAPP_NUMBER) is unset in this build, so external phone links stay omitted. Use the persisted enquiry form below or look up an existing order."}
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link href="/orders" className="pill-btn pill-btn--kumkum text-xs">
              <span>Track Order</span>
              <span className="pill-btn__circle">→</span>
            </Link>
            <Link href="/" className="pill-btn pill-btn--paper text-xs">
              <span>Return to Atelier</span>
            </Link>
            <Link href="/visit-the-store" className="pill-btn pill-btn--paper text-xs">
              <span>Store Information</span>
            </Link>
          </div>
        </div>

        <ContactEnquiryClient />
      </div>
    </SubpageLayout>
  );
}

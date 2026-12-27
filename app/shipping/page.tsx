import Link from "next/link";
import { BRAND } from "@/config/brand";
import { SubpageLayout } from "@/components/SubpageLayout";

export const metadata = {
  title: "Shipping & Delivery",
  description: "Shipping zone policy and dispatch details for ARUVI.",
};

export default function ShippingPage() {
  const configured = BRAND.commerce.hasDeliveryEstimator || !BRAND.isDemo;
  return (
    <SubpageLayout eyebrow="Support" title="Shipping & Delivery">
      <div className="rounded-3xl bg-white p-6 md:p-8 border border-[#15110d]/10 space-y-4 max-w-2xl">
        <p className="text-sm leading-relaxed text-[#6f685f]">
          {configured
            ? "Pin-code serviceability and insured shipping fees (standard and express) are calculated server-side in INR during quote and checkout from maintained service zones."
            : `${BRAND.demoDisclosure}. Courier transit SLAs remain disabled until merchant service zones (service_zones) or NEXT_PUBLIC_DELIVERY_CONFIGURED are supplied.`}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/orders" className="pill-btn pill-btn--kumkum text-xs">
            <span>Track an Order</span>
            <span className="pill-btn__circle">→</span>
          </Link>
          <Link href="/" className="pill-btn pill-btn--paper text-xs">
            <span>Back to Atelier</span>
          </Link>
        </div>
      </div>
    </SubpageLayout>
  );
}

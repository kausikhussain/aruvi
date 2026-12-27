import Link from "next/link";
import { BRAND } from "@/config/brand";
import { SubpageLayout } from "@/components/SubpageLayout";

export const metadata = {
  title: "Returns & Exchanges",
  description: "Return, cancellation, and refund workflow for ARUVI.",
};

export default function ReturnsPage() {
  return (
    <SubpageLayout eyebrow="Support" title="Returns & Exchanges">
      <div className="rounded-3xl bg-white p-6 md:p-8 border border-[#15110d]/10 space-y-4 max-w-2xl">
        <p className="text-sm leading-relaxed text-[#6f685f]">
          Orders may be cancelled prior to shipment from the order tracking page to release reserved inventory
          immediately. Once paid delivery is confirmed, eligible items may be submitted for return or exchange on
          your order page (`/orders`) for merchant review, refund settlement, and controlled restocking.
        </p>
        <p className="text-xs text-[#6f685f]">
          Status: {BRAND.demoDisclosure}. No live payments or physical shipments occur without merchant configuration.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/orders" className="pill-btn pill-btn--kumkum text-xs">
            <span>Track Order / Request Return</span>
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

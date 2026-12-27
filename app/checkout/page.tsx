import { BRAND } from "@/config/brand";
import { getServerCommerceMode } from "@/content/merchant";
import { SubpageLayout } from "@/components/SubpageLayout";
import { CheckoutClient } from "@/components/CheckoutClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Guest Checkout",
  description: `Authoritative INR quote and server-validated checkout for ${BRAND.name}.`,
};

export default function CheckoutPage() {
  const commerceMode = getServerCommerceMode();
  return (
    <SubpageLayout eyebrow="Checkout" title="Guest Order & Quote">
      <CheckoutClient
        commerceMode={commerceMode}
        whatsappNumber={BRAND.commerce.whatsappNumber}
      />
    </SubpageLayout>
  );
}

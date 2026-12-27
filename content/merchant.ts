export type CommerceProviderMode = "unconfigured" | "test-adapter" | "razorpay" | "enquiry";

export interface MerchantConfig {
  readonly isApprovedLiveMerchant: boolean;
  readonly isDemoDeployment: boolean;
  readonly hasAuthoritativeInventory: boolean;
  readonly hasDeliveryEstimator: boolean;
  readonly supportsCustomLoomMto: boolean;
  readonly verifiedFoundingYear: number | null;
  readonly verifiedZariClaim: boolean;
  readonly merchantLegalName: string;
  readonly originLabel: string | null;
  readonly hasPhysicalStore: boolean;
  readonly storeAddressLines: readonly string[];
  readonly storeHours: string;
  readonly commerceProvider: CommerceProviderMode;
  readonly whatsappNumber: string;
  readonly supportEmail: string;
}

const verifiedYearRaw = (process.env.NEXT_PUBLIC_VERIFIED_FOUNDING_YEAR ?? "").trim();
const parsedVerifiedYear =
  /^\d{4}$/.test(verifiedYearRaw) ? Number(verifiedYearRaw) : null;

/**
 * Editable editorial fixture identity, strictly separated from verified merchant claims.
 * Unverified historical dates (e.g. 1952), origins, and real-zari certifications remain
 * omitted unless verified credentials/flags are configured.
 */
export const DEMO_FIXTURES = {
  brandName: "ARUVI",
  establishmentText: null as string | null,
  establishmentYear: null as number | null,
  heroTaglineLeftTop: "Silk",
  heroTaglineLeftBottom: "for the",
  heroTaglineRightTop: "woven",
  heroTaglineRightBottom: "divine.",
  heroFullHeadline: "Silk for the woven divine.",
  heroSrReadingHeadline: "Silk woven for the divine.",
  heroNote: "Two-thread silk weaves and metallic zari borders shaped for sculptural movement.",
  moodsEyebrow: "The ARUVI textile archive",
  footerQuote: "Woven with heritage. Draped for today.",
  footerCreditLine: "© 2026 ARUVI · Digital Silk Atelier · Concept showcase.",
  demoBannerNote: "Concept showcase · Illustrative pricing",
  completeLookDiscountPercent: 10,
  loomBundleDiscountPercent: 10,
} as const;

export function getServerCommerceMode(): CommerceProviderMode {
  const rawMode = (process.env.COMMERCE_MODE ?? "").trim().toLowerCase();
  const hasRazorpayKeys = Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() &&
      process.env.RAZORPAY_KEY_SECRET?.trim() &&
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim()
  );
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");
  const testAdapterAllowed =
    rawMode === "test-adapter" &&
    process.env.ENABLE_TEST_PAYMENT_ADAPTER === "1" &&
    process.env.NODE_ENV !== "production";

  if (rawMode === "razorpay" && hasRazorpayKeys) {
    return "razorpay";
  }
  if (rawMode === "enquiry" && whatsappNumber.length >= 8) {
    return "enquiry";
  }
  if (testAdapterAllowed) {
    return "test-adapter";
  }
  return "unconfigured";
}

export const APPROVED_MERCHANT_CONFIG: MerchantConfig = {
  isApprovedLiveMerchant: process.env.NEXT_PUBLIC_LIVE_MERCHANT === "1",
  isDemoDeployment: process.env.NEXT_PUBLIC_LIVE_MERCHANT !== "1",
  hasAuthoritativeInventory: process.env.NEXT_PUBLIC_LIVE_MERCHANT === "1",
  hasDeliveryEstimator: process.env.NEXT_PUBLIC_DELIVERY_CONFIGURED === "1",
  supportsCustomLoomMto: process.env.NEXT_PUBLIC_LOOM_MTO_ENABLED === "1",
  verifiedFoundingYear: parsedVerifiedYear,
  verifiedZariClaim: process.env.NEXT_PUBLIC_VERIFIED_ZARI === "1",
  merchantLegalName: process.env.NEXT_PUBLIC_MERCHANT_NAME || DEMO_FIXTURES.brandName,
  originLabel: process.env.NEXT_PUBLIC_MERCHANT_ORIGIN?.trim() || null,
  hasPhysicalStore: process.env.NEXT_PUBLIC_PHYSICAL_STORE === "1",
  storeAddressLines: process.env.NEXT_PUBLIC_STORE_ADDRESS
    ? process.env.NEXT_PUBLIC_STORE_ADDRESS.split("|")
    : [],
  storeHours: process.env.NEXT_PUBLIC_STORE_HOURS || "By appointment (unconfigured)",
  commerceProvider: getServerCommerceMode(),
  whatsappNumber: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, ""),
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "",
};

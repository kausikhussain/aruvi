import { APPROVED_MERCHANT_CONFIG } from "@/content/merchant";
import { getDb } from "@/lib/db/client";
import { computeShippingPaise } from "@/lib/pricing";

export type ShippingMethod = "standard" | "express";

export interface ServiceZoneRow {
  readonly pin_prefix: string;
  readonly region_name: string;
  readonly serviceable: number;
  readonly standard_fee_paise: number;
  readonly express_fee_paise: number;
  readonly eta_label: string;
  readonly updated_at: string;
}

export interface ServiceabilityResult {
  readonly validFormat: boolean;
  readonly configured: boolean;
  readonly serviceable: boolean;
  readonly pinCode: string;
  readonly regionName: string | null;
  readonly standardFeePaise: number;
  readonly expressFeePaise: number;
  readonly etaLabel: string | null;
  readonly message: string;
}

export function checkPinServiceability(
  rawPin: string,
  subtotalPaise = 0
): ServiceabilityResult {
  const cleaned = rawPin.replace(/\D/g, "");
  if (!/^[1-9]\d{5}$/.test(cleaned)) {
    return {
      validFormat: false,
      configured: false,
      serviceable: false,
      pinCode: cleaned,
      regionName: null,
      standardFeePaise: 0,
      expressFeePaise: 0,
      etaLabel: null,
      message: "Enter a valid 6-digit Indian PIN code.",
    };
  }

  let matchedZone: ServiceZoneRow | undefined;
  let hasConfiguredZones = false;
  try {
    const db = getDb();
    const countRow = db
      .prepare("SELECT COUNT(*) AS cnt FROM service_zones")
      .get() as { cnt: number };
    hasConfiguredZones = Number(countRow?.cnt ?? 0) > 0;

    if (hasConfiguredZones) {
      const prefixes = [cleaned, cleaned.slice(0, 3), cleaned.slice(0, 2), cleaned.slice(0, 1)];
      for (const prefix of prefixes) {
        matchedZone = db
          .prepare("SELECT * FROM service_zones WHERE pin_prefix = ? LIMIT 1")
          .get(prefix) as unknown as ServiceZoneRow | undefined;
        if (matchedZone) break;
      }
    }
  } catch {
    hasConfiguredZones = false;
  }

  const deliveryEnabled = APPROVED_MERCHANT_CONFIG.hasDeliveryEstimator || hasConfiguredZones;
  if (!deliveryEnabled) {
    return {
      validFormat: true,
      configured: false,
      serviceable: true,
      pinCode: cleaned,
      regionName: null,
      standardFeePaise: 0,
      expressFeePaise: 0,
      etaLabel: null,
      message: `PIN ${cleaned} format validated. Delivery zones and carrier SLAs require merchant fulfillment configuration (NEXT_PUBLIC_DELIVERY_CONFIGURED or seeded service_zones).`,
    };
  }

  if (matchedZone) {
    if (matchedZone.serviceable === 0) {
      return {
        validFormat: true,
        configured: true,
        serviceable: false,
        pinCode: cleaned,
        regionName: matchedZone.region_name,
        standardFeePaise: 0,
        expressFeePaise: 0,
        etaLabel: matchedZone.eta_label,
        message: `PIN ${cleaned} (${matchedZone.region_name}) is outside current courier service zones.`,
      };
    }
    const baseStandard =
      subtotalPaise >= 1_500_000 ? 0 : matchedZone.standard_fee_paise;
    return {
      validFormat: true,
      configured: true,
      serviceable: true,
      pinCode: cleaned,
      regionName: matchedZone.region_name,
      standardFeePaise: baseStandard,
      expressFeePaise: matchedZone.express_fee_paise,
      etaLabel: matchedZone.eta_label,
      message: `PIN ${cleaned} · ${matchedZone.region_name} (${matchedZone.eta_label}).`,
    };
  }

  if (hasConfiguredZones && cleaned.startsWith("99")) {
    return {
      validFormat: true,
      configured: true,
      serviceable: false,
      pinCode: cleaned,
      regionName: "Unserviceable test range",
      standardFeePaise: 0,
      expressFeePaise: 0,
      etaLabel: null,
      message: `PIN ${cleaned} is currently unserviceable.`,
    };
  }

  const standardFeePaise = computeShippingPaise(subtotalPaise, cleaned);
  return {
    validFormat: true,
    configured: true,
    serviceable: true,
    pinCode: cleaned,
    regionName: "National Courier Network",
    standardFeePaise,
    expressFeePaise: 45_000,
    etaLabel: "Standard courier window",
    message: `PIN ${cleaned} · Standard service (${standardFeePaise === 0 ? "Complimentary over ₹15,000" : `₹${Math.round(standardFeePaise / 100)}`}).`,
  };
}

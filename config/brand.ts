import {
  APPROVED_MERCHANT_CONFIG,
  DEMO_FIXTURES,
  type CommerceProviderMode,
} from "@/content/merchant";

export type CommerceMode = CommerceProviderMode;

export interface BrandConfig {
  readonly name: string;
  readonly shortName: string;
  readonly tagline: string;
  readonly shortTag: string;
  readonly isDemo: boolean;
  readonly isDemoDeployment: boolean;
  readonly establishmentText: string | null;
  readonly establishmentYear: number | null;
  readonly verifiedOrigin: string | null;
  readonly verifiedCraftClaims: readonly string[];
  readonly crestSubtitle: string;
  readonly heritageClaims: {
    readonly verifiedAge: boolean;
    readonly verifiedOrigin: boolean;
    readonly verifiedZariPurity: boolean;
  };
  readonly demoDisclosure: string;
  readonly copyrightLine: string;
  readonly palette: {
    readonly ink: string;
    readonly warmBlack: string;
    readonly muted: string;
    readonly gold: string;
    readonly goldLight: string;
    readonly kumkum: string;
    readonly kumkumDeep: string;
    readonly paper: string;
    readonly paperWarm: string;
    readonly theatre: string;
    readonly ribbon: string;
  };
  readonly navLinks: readonly {
    readonly id: string;
    readonly label: string;
    readonly href: string;
  }[];
  readonly visitStoreHref: string;
  readonly sectionCopy: {
    readonly hero: {
      readonly eyebrow: string;
      readonly leftTop: string;
      readonly leftBottom: string;
      readonly rightTop: string;
      readonly rightBottom: string;
      readonly fullTitle: string;
      readonly srTitle: string;
      readonly note: string;
    };
    readonly moods: {
      readonly eyebrow: string;
      readonly title: string;
      readonly lead: string;
      readonly note: string;
    };
    readonly fullLook: {
      readonly eyebrow: string;
      readonly title: string;
      readonly lead: string;
      readonly note: string;
    };
    readonly endless: {
      readonly eyebrow: string;
      readonly title: string;
      readonly lead: string;
    };
    readonly catalogue: {
      readonly eyebrow: string;
      readonly title: string;
      readonly lead: string;
    };
    readonly rail: {
      readonly eyebrow: string;
      readonly title: string;
      readonly lead: string;
      readonly note: string;
    };
    readonly films: {
      readonly eyebrow: string;
      readonly title: string;
      readonly lead: string;
      readonly note: string;
    };
    readonly bridal: {
      readonly eyebrow: string;
      readonly title: string;
      readonly lead: string;
      readonly note: string;
    };
    readonly loom: {
      readonly eyebrow: string;
      readonly title: string;
      readonly lead: string;
      readonly note: string;
    };
    readonly footer: {
      readonly title: string;
      readonly newsletterPrompt: string;
    };
  };
  readonly ribbonItems: readonly {
    readonly tag: string;
    readonly text: string;
  }[];
  readonly commerce: {
    readonly mode: CommerceMode;
    readonly whatsappNumber: string;
    readonly bundleDiscountPercent: number;
    readonly hasAuthoritativeInventory: boolean;
    readonly hasDeliveryEstimator: boolean;
    readonly supportsCustomLoomMto: boolean;
  };
}

export const brand: BrandConfig = {
  name: APPROVED_MERCHANT_CONFIG.merchantLegalName,
  shortName: DEMO_FIXTURES.brandName,
  tagline: DEMO_FIXTURES.heroFullHeadline,
  shortTag: "Indian Silk Saree House",
  isDemo: APPROVED_MERCHANT_CONFIG.isDemoDeployment,
  isDemoDeployment: APPROVED_MERCHANT_CONFIG.isDemoDeployment,
  establishmentText: APPROVED_MERCHANT_CONFIG.verifiedFoundingYear
    ? `ESTD ${APPROVED_MERCHANT_CONFIG.verifiedFoundingYear}`
    : null,
  establishmentYear: APPROVED_MERCHANT_CONFIG.verifiedFoundingYear,
  verifiedOrigin: APPROVED_MERCHANT_CONFIG.originLabel,
  verifiedCraftClaims: APPROVED_MERCHANT_CONFIG.verifiedZariClaim
    ? ["Verified metallic zari"]
    : [],
  crestSubtitle: APPROVED_MERCHANT_CONFIG.verifiedFoundingYear
    ? `ESTD ${APPROVED_MERCHANT_CONFIG.verifiedFoundingYear}`
    : "",
  heritageClaims: {
    verifiedAge: Boolean(APPROVED_MERCHANT_CONFIG.verifiedFoundingYear),
    verifiedOrigin: Boolean(APPROVED_MERCHANT_CONFIG.originLabel),
    verifiedZariPurity: APPROVED_MERCHANT_CONFIG.verifiedZariClaim,
  },
  demoDisclosure: "Concept showcase · Illustrative pricing",
  copyrightLine:
    APPROVED_MERCHANT_CONFIG.verifiedFoundingYear && APPROVED_MERCHANT_CONFIG.originLabel
      ? `© 2026 ${APPROVED_MERCHANT_CONFIG.merchantLegalName}, ${APPROVED_MERCHANT_CONFIG.originLabel}. ESTD ${APPROVED_MERCHANT_CONFIG.verifiedFoundingYear}.`
      : DEMO_FIXTURES.footerCreditLine,
  palette: {
    ink: "#15110d",
    warmBlack: "#1c1512",
    muted: "#6f685f",
    gold: "#b8862f",
    goldLight: "#e2b65c",
    kumkum: "#8e1b2c",
    kumkumDeep: "#5d1320",
    paper: "#ffffff",
    paperWarm: "#faf8f4",
    theatre: "#170c0a",
    ribbon: "#2b0c15",
  },
  navLinks: [
    { id: "hero", label: "Home", href: "#hero" },
    { id: "moods", label: "Moods", href: "#moods" },
    { id: "full-look", label: "Try the Look", href: "#full-look" },
    { id: "endless", label: "The Muse", href: "#endless" },
    { id: "catalogue", label: "All Sarees", href: "#catalogue" },
    { id: "rail", label: "The Rack", href: "#rail" },
    { id: "films", label: "Reels", href: "#films" },
    { id: "bridal", label: "Bridal", href: "#bridal" },
    { id: "loom", label: "The Loom", href: "#loom" },
  ],
  visitStoreHref: APPROVED_MERCHANT_CONFIG.hasPhysicalStore
    ? "/visit-the-store"
    : "/catalogue",
  sectionCopy: {
    hero: {
      eyebrow: "Atelier Edition",
      leftTop: DEMO_FIXTURES.heroTaglineLeftTop,
      leftBottom: DEMO_FIXTURES.heroTaglineLeftBottom,
      rightTop: DEMO_FIXTURES.heroTaglineRightTop,
      rightBottom: DEMO_FIXTURES.heroTaglineRightBottom,
      fullTitle: DEMO_FIXTURES.heroFullHeadline,
      srTitle: DEMO_FIXTURES.heroSrReadingHeadline,
      note: DEMO_FIXTURES.heroNote,
    },
    moods: {
      eyebrow: DEMO_FIXTURES.moodsEyebrow,
      title: "Six moods.",
      lead: "Timeless drapes.",
      note: "Six windows, six silks. Draw a curtain aside to see who is wearing it.",
    },
    fullLook: {
      eyebrow: "Styled head to toe",
      title: "Try the",
      lead: "Look.",
      note: "Hold a piece to see how she wears it.",
    },
    endless: {
      eyebrow: "The Muse",
      title: "One endless",
      lead: "saree.",
    },
    catalogue: {
      eyebrow: "All sarees",
      title: "Find your",
      lead: "forever saree.",
    },
    rail: {
      eyebrow: "The Rack",
      title: "Every silk,",
      lead: "on the rail.",
      note: "Brush your hand through the silks, or take one off the rail.",
    },
    films: {
      eyebrow: "The Muse Reels",
      title: "Silk,",
      lead: "in motion.",
      note: "Five drapes filmed the way they are lived in — lamp rooms, temple lanes, a morning by the sea. Tap the centre reel to watch it full screen, with sound.",
    },
    bridal: {
      eyebrow: "For the muhurtham, and every vow after",
      title: "The Bridal",
      lead: "Collection.",
      note: "Carry the flame. Touch a lamp and its bride steps into the light.",
    },
    loom: {
      eyebrow: "Weave your own",
      title: "Three silks,",
      lead: "one weave.",
      note: "Move across the loom to throw the shuttle. Choose any three silks and take them home at 10% off.",
    },
    footer: {
      title: DEMO_FIXTURES.footerQuote,
      newsletterPrompt: "Notes from the house, never too often.",
    },
  },
  ribbonItems: [
    { tag: "THE LOOMS", text: "Two-thread warp and weft silk weaves, shaped for light" },
    { tag: "TRY THE LOOK", text: "Eight curated saree ensembles, styled head to toe" },
    { tag: "ALL SAREES", text: "Browse every silhouette across six textile categories" },
    { tag: "ZARI BORDER", text: "Metallic gold threadwork along classic temple motifs" },
    { tag: "THE RACK", text: "Brush through hanging sarees, half sarees, and blouses" },
    { tag: "THE MUSE REELS", text: "Five vertical editorial studies with caption tracks" },
    { tag: "BRIDAL", text: "Seven bridal palettes illuminated lamp by lamp" },
  ],
  commerce: {
    mode: APPROVED_MERCHANT_CONFIG.commerceProvider,
    whatsappNumber: APPROVED_MERCHANT_CONFIG.whatsappNumber,
    bundleDiscountPercent: DEMO_FIXTURES.completeLookDiscountPercent,
    hasAuthoritativeInventory: APPROVED_MERCHANT_CONFIG.hasAuthoritativeInventory,
    hasDeliveryEstimator: APPROVED_MERCHANT_CONFIG.hasDeliveryEstimator,
    supportsCustomLoomMto: APPROVED_MERCHANT_CONFIG.supportsCustomLoomMto,
  },
};

export const BRAND = brand;

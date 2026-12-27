"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { BRAND } from "@/config/brand";
import {
  resolveAuthoritativeProduct,
  sanitizeBagItem,
  sanitizeWishlistItem,
} from "@/lib/catalogIndex";
import { repriceGroupedBundles } from "@/lib/pricing";

export interface BagItem {
  readonly uid: string;
  readonly productId: string;
  readonly slug: string;
  readonly name: string;
  readonly subtitle: string;
  readonly sectionSource: string;
  readonly image: string;
  readonly unitPricePaise: number;
  readonly quantity: number;
  readonly size?: string;
  readonly discountPercent?: number;
  readonly bundleGroupId?: string;
  readonly bundleLabel?: string;
  readonly bundleRequiredCount?: number;
  readonly customWeave?: {
    readonly borderName: string;
    readonly bodyName: string;
    readonly palluName: string;
  };
  readonly bundleItems?: readonly string[];
}

export interface WishlistItem {
  readonly productId: string;
  readonly slug: string;
  readonly name: string;
  readonly category: string;
  readonly pricePaise: number;
  readonly image: string;
}

export interface CatalogueFilterState {
  readonly category: string;
  readonly color: string;
  readonly priceRange: string;
}

export interface OriginRestoreState {
  readonly sectionId: string;
  readonly scrollY: number;
  readonly catalogueFilter?: CatalogueFilterState;
  readonly catalogueQuery?: string;
  readonly catalogueSort?: string;
  readonly catalogueViewMode?: "arc" | "list";
  readonly catalogueIndex?: number;
  readonly heroSilkIndex?: number;
}

interface PersistedSlice {
  bag: BagItem[];
  wishlist: WishlistItem[];
  activeSection: string;
  heroSilkIndex: number;
  selectedMoodId: string;
  fullLookIndex: number;
  catalogueCenterIndex: number;
  catalogueFilter: CatalogueFilterState;
  catalogueQuery: string;
  catalogueSort: "featured" | "price-asc" | "price-desc" | "name-asc";
  catalogueViewMode: "arc" | "list";
  railCategory: string;
  globalPaused: boolean;
  lastOrigin: OriginRestoreState | null;
}

interface AtelierStore extends PersistedSlice {
  bagOpen: boolean;
  wishlistOpen: boolean;
  repricingNotice: string | null;
  lastRemovedItem: BagItem | null;
  lastFeedback: { label: string; at: number } | null;

  addToBag: (item: Omit<BagItem, "quantity"> & { quantity?: number }) => void;
  addBundleToBag: (
    items: readonly (Omit<BagItem, "quantity"> & { quantity?: number })[],
    feedbackLabel: string
  ) => void;
  updateBagQuantity: (uid: string, delta: number) => void;
  removeFromBag: (uid: string) => void;
  undoLastRemove: () => void;
  clearBag: () => void;
  dismissRepricingNotice: () => void;

  toggleWishlist: (item: WishlistItem) => boolean;
  removeFromWishlist: (productId: string) => void;

  setBagOpen: (open: boolean) => void;
  setWishlistOpen: (open: boolean) => void;
  setActiveSection: (sectionId: string) => void;
  setHeroSilkIndex: (index: number) => void;
  setSelectedMoodId: (id: string) => void;
  setFullLookIndex: (index: number) => void;
  setCatalogueCenterIndex: (index: number) => void;
  setCatalogueFilter: (patch: Partial<CatalogueFilterState>) => void;
  setCatalogueQuery: (query: string) => void;
  setCatalogueSort: (sort: "featured" | "price-asc" | "price-desc" | "name-asc") => void;
  setCatalogueViewMode: (mode: "arc" | "list") => void;
  setRailCategory: (category: string) => void;
  setGlobalPaused: (paused: boolean) => void;
  saveOriginState: (origin: OriginRestoreState | null) => void;
  clearFeedback: () => void;
}

const DEFAULT_FILTER: CatalogueFilterState = {
  category: "All",
  color: "All",
  priceRange: "All",
};

export const STORAGE_KEY = "aruvi-storefront-v1";

const PersistedBagItemSchema = z.object({
  uid: z.string().min(1),
  productId: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  subtitle: z.string(),
  sectionSource: z.string(),
  image: z.string().min(1),
  unitPricePaise: z.number().nonnegative(),
  quantity: z.number().int().positive(),
  size: z.string().optional(),
  discountPercent: z.number().optional(),
  bundleGroupId: z.string().optional(),
  bundleLabel: z.string().optional(),
  bundleRequiredCount: z.number().int().positive().optional(),
  customWeave: z
    .object({
      borderName: z.string().min(1),
      bodyName: z.string().min(1),
      palluName: z.string().min(1),
    })
    .optional(),
  bundleItems: z.array(z.string()).max(32).optional(),
});

const PersistedWishlistItemSchema = z.object({
  productId: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  category: z.string(),
  pricePaise: z.number().nonnegative(),
  image: z.string().min(1),
});

const PersistedStorageEnvelopeSchema = z.object({
  state: z.object({
    bag: z.array(z.unknown()).max(100).optional(),
    wishlist: z.array(z.unknown()).max(100).optional(),
    heroSilkIndex: z.number().int().min(0).max(7).optional(),
    selectedMoodId: z.string().optional(),
    fullLookIndex: z.number().int().min(0).max(7).optional(),
    catalogueCenterIndex: z.number().int().nonnegative().optional(),
    catalogueFilter: z
      .object({
        category: z.string(),
        color: z.string(),
        priceRange: z.string(),
      })
      .optional(),
    catalogueQuery: z.string().optional(),
    catalogueSort: z.enum(["featured", "price-asc", "price-desc", "name-asc"]).optional(),
    catalogueViewMode: z.enum(["arc", "list"]).optional(),
    railCategory: z.string().optional(),
    globalPaused: z.boolean().optional(),
    lastOrigin: z
      .object({
        sectionId: z.string(),
        scrollY: z.number(),
        heroSilkIndex: z.number().optional(),
        catalogueIndex: z.number().optional(),
        catalogueFilter: z
          .object({
            category: z.string(),
            color: z.string(),
            priceRange: z.string(),
          })
          .optional(),
      })
      .nullable()
      .optional(),
  }),
  version: z.number().optional(),
});

function sanitizePersistedBagAndWishlist(
  rawBag: readonly unknown[] = [],
  rawWishlist: readonly unknown[] = []
): { bag: BagItem[]; wishlist: WishlistItem[] } {
  const sanitizedRaw: BagItem[] = [];
  for (const entry of rawBag) {
    const parsed = PersistedBagItemSchema.safeParse(entry);
    if (!parsed.success) continue;
    const clean = sanitizeBagItem(parsed.data);
    if (clean) sanitizedRaw.push(clean);
  }
  const { items: bag } = repriceGroupedBundles(
    sanitizedRaw,
    BRAND.commerce.bundleDiscountPercent
  );

  const wishlist: WishlistItem[] = [];
  const seenIds = new Set<string>();
  for (const entry of rawWishlist) {
    const parsed = PersistedWishlistItemSchema.safeParse(entry);
    if (!parsed.success || seenIds.has(parsed.data.productId)) continue;
    const clean = sanitizeWishlistItem(parsed.data);
    if (clean) {
      seenIds.add(clean.productId);
      wishlist.push(clean);
    }
  }

  return { bag, wishlist };
}

export function createValidatedAtelierStorage(backing?: Storage): {
  getItem: (name: string) => string | null;
  setItem: (name: string, value: string) => void;
  removeItem: (name: string) => void;
} {
  const getTarget = (): Storage | null => {
    if (backing) return backing;
    if (typeof window !== "undefined") return window.localStorage;
    return null;
  };

  return {
    getItem: (name) => {
      const storage = getTarget();
      if (!storage) return null;
      const raw = storage.getItem(name);
      if (!raw) return null;

      try {
        const parsedJson: unknown = JSON.parse(raw);
        const envelope = PersistedStorageEnvelopeSchema.safeParse(parsedJson);
        if (!envelope.success) {
          storage.removeItem(name);
          return null;
        }
        const s = envelope.data.state;
        const { bag, wishlist } = sanitizePersistedBagAndWishlist(s.bag ?? [], s.wishlist ?? []);
        return JSON.stringify({
          state: {
            bag,
            wishlist,
            heroSilkIndex: s.heroSilkIndex ?? 1,
            selectedMoodId: s.selectedMoodId ?? "festive-radiance",
            fullLookIndex: s.fullLookIndex ?? 3,
            catalogueCenterIndex: s.catalogueCenterIndex ?? 10,
            catalogueFilter: s.catalogueFilter ?? DEFAULT_FILTER,
            catalogueQuery: s.catalogueQuery ?? "",
            catalogueSort: s.catalogueSort ?? "featured",
            catalogueViewMode: s.catalogueViewMode ?? "arc",
            railCategory: s.railCategory ?? "Silk Sarees",
            globalPaused: s.globalPaused ?? false,
            lastOrigin: s.lastOrigin ?? null,
          },
          version: envelope.data.version ?? 2,
        });
      } catch {
        try {
          storage.removeItem(name);
        } catch {
          // Ignore storage quota/security errors
        }
        return null;
      }
    },
    setItem: (name, value) => {
      const storage = getTarget();
      if (!storage) return;
      try {
        storage.setItem(name, value);
      } catch {
        // Ignore storage quota errors
      }
    },
    removeItem: (name) => {
      const storage = getTarget();
      if (!storage) return;
      try {
        storage.removeItem(name);
      } catch {
        // Ignore errors
      }
    },
  };
}

export const useAtelierStore = create<AtelierStore>()(
  persist(
    (set, get) => ({
      bag: [],
      wishlist: [],
      bagOpen: false,
      wishlistOpen: false,
      repricingNotice: null,
      lastRemovedItem: null,
      activeSection: "hero",
      // Default to swatch index 1 ("Magenta Shot Silk · ₹29,800") matching reference 01
      heroSilkIndex: 1,
      // Default to 4th arch ("Festive Radiance") on desktop matching reference 03
      selectedMoodId: "festive-radiance",
      // Default to 4 of 8 ("Turquoise Tide") matching reference 04
      fullLookIndex: 3,
      // Default to "Maalai Marigold Linen" (idx 10, ₹8,900) matching reference 07
      catalogueCenterIndex: 10,
      catalogueFilter: DEFAULT_FILTER,
      catalogueQuery: "",
      catalogueSort: "featured",
      catalogueViewMode: "arc",
      railCategory: "Silk Sarees",
      globalPaused: false,
      lastOrigin: null,
      lastFeedback: null,

      addToBag: (incoming) => {
        const clean = sanitizeBagItem({
          ...incoming,
          quantity: Math.max(1, incoming.quantity ?? 1),
        });
        if (!clean) return;
        set((state) => {
          const idx = state.bag.findIndex((b) => b.uid === clean.uid);
          const nextBag = [...state.bag];
          if (idx >= 0) {
            const existing = nextBag[idx]!;
            const resolved = resolveAuthoritativeProduct(existing.productId);
            const cap = resolved?.stockCount ?? 3;
            nextBag[idx] = {
              ...existing,
              quantity: Math.min(cap, existing.quantity + clean.quantity),
            };
          } else {
            nextBag.push(clean);
          }
          const { items } = repriceGroupedBundles(nextBag, BRAND.commerce.bundleDiscountPercent);
          return {
            bag: items,
            repricingNotice: null,
            lastFeedback: { label: `Added ${clean.name}`, at: Date.now() },
          };
        });
      },

      addBundleToBag: (incomingItems, feedbackLabel) => {
        set((state) => {
          const nextBag = [...state.bag];
          for (const incoming of incomingItems) {
            const clean = sanitizeBagItem({
              ...incoming,
              quantity: Math.max(1, incoming.quantity ?? 1),
            });
            if (!clean) continue;
            const idx = nextBag.findIndex((b) => b.uid === clean.uid);
            if (idx >= 0) {
              const existing = nextBag[idx]!;
              nextBag[idx] = { ...existing, quantity: existing.quantity + clean.quantity };
            } else {
              nextBag.push(clean);
            }
          }
          const { items } = repriceGroupedBundles(nextBag, BRAND.commerce.bundleDiscountPercent);
          return {
            bag: items,
            repricingNotice: null,
            lastFeedback: { label: feedbackLabel, at: Date.now() },
          };
        });
      },

      updateBagQuantity: (uid, delta) => {
        set((state) => {
          const removedTarget =
            delta < 0
              ? state.bag.find((i) => i.uid === uid && i.quantity + delta <= 0) ?? null
              : null;
          const mapped = state.bag
            .map((item) => {
              if (item.uid !== uid) return item;
              const resolved = resolveAuthoritativeProduct(item.productId);
              const cap = resolved?.stockCount ?? 3;
              return { ...item, quantity: Math.min(cap, item.quantity + delta) };
            })
            .filter((item) => item.quantity > 0);
          const { items, brokenBundleLabels } = repriceGroupedBundles(
            mapped,
            BRAND.commerce.bundleDiscountPercent
          );
          const notice =
            brokenBundleLabels.length > 0
              ? `10% offer removed from ${brokenBundleLabels.join(", ")} — full bundle requires every piece in the group.`
              : state.repricingNotice;
          return {
            bag: items,
            repricingNotice: notice,
            lastRemovedItem: removedTarget ?? state.lastRemovedItem,
          };
        });
      },

      removeFromBag: (uid) => {
        set((state) => {
          const removed = state.bag.find((item) => item.uid === uid) ?? null;
          const filtered = state.bag.filter((item) => item.uid !== uid);
          const { items, brokenBundleLabels } = repriceGroupedBundles(
            filtered,
            BRAND.commerce.bundleDiscountPercent
          );
          const notice =
            brokenBundleLabels.length > 0
              ? `10% offer removed from ${brokenBundleLabels.join(", ")} — remaining pieces repriced to standard unit prices.`
              : null;
          return {
            bag: items,
            repricingNotice: notice,
            lastRemovedItem: removed,
            lastFeedback: removed ? { label: `Removed ${removed.name}`, at: Date.now() } : state.lastFeedback,
          };
        });
      },

      undoLastRemove: () => {
        const last = get().lastRemovedItem;
        if (!last) return;
        set((state) => {
          if (state.bag.some((i) => i.uid === last.uid)) {
            return { lastRemovedItem: null };
          }
          const next = [...state.bag, last];
          const { items } = repriceGroupedBundles(next, BRAND.commerce.bundleDiscountPercent);
          return {
            bag: items,
            lastRemovedItem: null,
            repricingNotice: null,
            lastFeedback: { label: `Restored ${last.name}`, at: Date.now() },
          };
        });
      },

      clearBag: () => set({ bag: [], repricingNotice: null, lastRemovedItem: null }),
      dismissRepricingNotice: () => set({ repricingNotice: null }),

      toggleWishlist: (item) => {
        const clean = sanitizeWishlistItem(item);
        if (!clean) return false;
        const exists = get().wishlist.some((w) => w.productId === clean.productId);
        set((state) => ({
          wishlist: exists
            ? state.wishlist.filter((w) => w.productId !== clean.productId)
            : [...state.wishlist, clean],
          lastFeedback: {
            label: exists ? `Removed ${clean.name} from wishlist` : `Saved ${clean.name}`,
            at: Date.now(),
          },
        }));
        return !exists;
      },

      removeFromWishlist: (productId) => {
        set((state) => ({
          wishlist: state.wishlist.filter((w) => w.productId !== productId),
        }));
      },

      setBagOpen: (open) => set({ bagOpen: open, wishlistOpen: open ? false : get().wishlistOpen }),
      setWishlistOpen: (open) => set({ wishlistOpen: open, bagOpen: open ? false : get().bagOpen }),
      setActiveSection: (activeSection) => set({ activeSection }),
      setHeroSilkIndex: (heroSilkIndex) => set({ heroSilkIndex }),
      setSelectedMoodId: (selectedMoodId) => set({ selectedMoodId }),
      setFullLookIndex: (fullLookIndex) => set({ fullLookIndex }),
      setCatalogueCenterIndex: (catalogueCenterIndex) => set({ catalogueCenterIndex }),
      setCatalogueFilter: (patch) =>
        set((state) => ({
          catalogueFilter: { ...state.catalogueFilter, ...patch },
        })),
      setCatalogueQuery: (catalogueQuery) => set({ catalogueQuery }),
      setCatalogueSort: (catalogueSort) => set({ catalogueSort }),
      setCatalogueViewMode: (catalogueViewMode) => set({ catalogueViewMode }),
      setRailCategory: (railCategory) => set({ railCategory }),
      setGlobalPaused: (globalPaused) => set({ globalPaused }),
      saveOriginState: (lastOrigin) => set({ lastOrigin }),
      clearFeedback: () => set({ lastFeedback: null }),
    }),
    {
      name: STORAGE_KEY,
      version: 2,
      storage: createJSONStorage(() => createValidatedAtelierStorage()),
      partialize: (state): PersistedSlice => ({
        bag: state.bag,
        wishlist: state.wishlist,
        activeSection: state.activeSection,
        heroSilkIndex: state.heroSilkIndex,
        selectedMoodId: state.selectedMoodId,
        fullLookIndex: state.fullLookIndex,
        catalogueCenterIndex: state.catalogueCenterIndex,
        catalogueFilter: state.catalogueFilter,
        catalogueQuery: state.catalogueQuery,
        catalogueSort: state.catalogueSort,
        catalogueViewMode: state.catalogueViewMode,
        railCategory: state.railCategory,
        globalPaused: state.globalPaused,
        lastOrigin: state.lastOrigin,
      }),
    }
  )
);

const GLOBAL_SYNC_FLAG = "__aruviStorageSyncBound";

if (
  typeof window !== "undefined" &&
  !(window as unknown as Record<string, boolean>)[GLOBAL_SYNC_FLAG]
) {
  (window as unknown as Record<string, boolean>)[GLOBAL_SYNC_FLAG] = true;
  window.addEventListener("storage", (ev) => {
    if (ev.key === STORAGE_KEY) {
      void useAtelierStore.persist.rehydrate();
    }
  });
}

const emptySubscribe = () => () => {};

export function useAtelierHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

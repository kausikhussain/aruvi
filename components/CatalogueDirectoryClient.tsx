"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { getAllSearchableCatalogItems, type UnifiedCatalogEntry } from "@/lib/catalogIndex";
import {
  SAREE_CATEGORIES,
  SAREE_COLORS,
  SAREE_PRICE_RANGES,
  SAREE_SORT_OPTIONS,
  type CatalogueSortId,
} from "@/content/catalogue";
import { RAIL_CATEGORIES } from "@/content/rail";
import { formatINR } from "@/lib/pricing";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";
import { MediaSlot } from "@/components/MediaSlot";

const ENTRY_TYPES = ["All", "Saree", "Half Saree", "Blouse"] as const;

export function CatalogueDirectoryClient() {
  const hydrated = useAtelierHydrated();
  const addToBag = useAtelierStore((s) => s.addToBag);
  const toggleWishlist = useAtelierStore((s) => s.toggleWishlist);
  const wishlist = useAtelierStore((s) => s.wishlist);

  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<(typeof ENTRY_TYPES)[number]>("All");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [colorFilter, setColorFilter] = useState<string>("All");
  const [priceRangeId, setPriceRangeId] = useState<string>("All");
  const [sortBy, setSortBy] = useState<CatalogueSortId>("featured");
  const [pulseId, setPulseId] = useState<string | null>(null);

  const allItems = useMemo(() => getAllSearchableCatalogItems(), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const range = SAREE_PRICE_RANGES.find((r) => r.id === priceRangeId) ?? SAREE_PRICE_RANGES[0];
    const items = allItems.filter((item) => {
      if (kindFilter === "Saree" && item.kind !== "saree") return false;
      if (kindFilter === "Half Saree" && item.kind !== "half-saree") return false;
      if (kindFilter === "Blouse" && item.kind !== "blouse") return false;
      if (categoryFilter !== "All" && item.category !== categoryFilter) return false;
      if (colorFilter !== "All" && item.color !== colorFilter) return false;
      if (item.pricePaise < range.minPaise || item.pricePaise > range.maxPaise) return false;
      if (q) {
        const hay = `${item.name} ${item.productId} ${item.category} ${item.color} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sortBy === "price-asc") {
      return [...items].sort((a, b) => a.pricePaise - b.pricePaise);
    }
    if (sortBy === "price-desc") {
      return [...items].sort((a, b) => b.pricePaise - a.pricePaise);
    }
    if (sortBy === "name-asc") {
      return [...items].sort((a, b) => a.name.localeCompare(b.name));
    }
    return items;
  }, [allItems, categoryFilter, colorFilter, kindFilter, priceRangeId, query, sortBy]);

  const allCategories = useMemo(() => {
    const extra = RAIL_CATEGORIES.filter(
      (c) => c !== "All pieces" && !(SAREE_CATEGORIES as readonly string[]).includes(c)
    );
    return [...SAREE_CATEGORIES, ...extra];
  }, []);

  const handleQuickAdd = (item: UnifiedCatalogEntry) => {
    const defaultSize = item.hasSizes && item.sizes?.length ? item.sizes[1] ?? item.sizes[0] : undefined;
    addToBag({
      uid: defaultSize ? `${item.productId}-sz${defaultSize}` : item.productId,
      productId: item.productId,
      slug: item.slug,
      name: item.name,
      subtitle: `${item.category}${defaultSize ? ` · Size ${defaultSize}` : ""}`,
      sectionSource: "Directory",
      image: item.image,
      unitPricePaise: item.pricePaise,
      ...(defaultSize ? { size: defaultSize } : {}),
    });
    setPulseId(item.productId);
    window.setTimeout(() => setPulseId(null), 900);
  };

  return (
    <div className="space-y-6">
      {/* Search & Filters Bar */}
      <div className="rounded-3xl bg-white p-5 md:p-6 border border-[#15110d]/10 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <label htmlFor="directory-search" className="sr-only">
              Search sarees, half sarees, and blouses
            </label>
            <input
              id="directory-search"
              data-testid="directory-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by saree name, Kanjivaram, checks, colour, weave..."
              className="w-full h-11 rounded-full border border-[#15110d]/18 bg-[#faf8f4] px-5 text-sm text-[#15110d] placeholder:text-[#6f685f] focus:border-[#b8862f] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ENTRY_TYPES.map((t) => {
              const active = kindFilter === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setKindFilter(t)}
                  aria-pressed={active}
                  className="rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer"
                  style={{
                    background: active ? "#8e1b2c" : "#faf8f4",
                    color: active ? "#ffffff" : "#15110d",
                  }}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter directory category"
              className="h-9 rounded-full border border-[#15110d]/15 bg-white px-3.5 text-xs font-medium cursor-pointer"
            >
              {allCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "All" ? "All Categories" : cat}
                </option>
              ))}
            </select>

            <select
              value={colorFilter}
              onChange={(e) => setColorFilter(e.target.value)}
              aria-label="Filter directory colour"
              className="h-9 rounded-full border border-[#15110d]/15 bg-white px-3.5 text-xs font-medium cursor-pointer"
            >
              {SAREE_COLORS.map((col) => (
                <option key={col} value={col}>
                  {col === "All" ? "All Colours" : col}
                </option>
              ))}
            </select>

            <select
              value={priceRangeId}
              onChange={(e) => setPriceRangeId(e.target.value)}
              aria-label="Filter directory price"
              className="h-9 rounded-full border border-[#15110d]/15 bg-white px-3.5 text-xs font-medium cursor-pointer"
            >
              {SAREE_PRICE_RANGES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id === "All" ? "All Prices" : r.label}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CatalogueSortId)}
              aria-label="Sort directory items"
              data-testid="directory-sort-select"
              className="h-9 rounded-full border border-[#15110d]/15 bg-white px-3.5 text-xs font-medium cursor-pointer"
            >
              {SAREE_SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.id === "featured" ? "Sort: Featured" : opt.label}
                </option>
              ))}
            </select>

            {(query || kindFilter !== "All" || categoryFilter !== "All" || colorFilter !== "All" || priceRangeId !== "All" || sortBy !== "featured") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setKindFilter("All");
                  setCategoryFilter("All");
                  setColorFilter("All");
                  setPriceRangeId("All");
                  setSortBy("featured");
                }}
                data-testid="directory-reset-filters"
                className="h-9 rounded-full border border-[#8e1b2c]/30 px-3.5 text-xs font-semibold text-[#8e1b2c] hover:bg-[#8e1b2c] hover:text-white cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>

          <p className="text-xs font-medium text-[#6f685f]" role="status" aria-live="polite" data-testid="directory-result-count">
            Showing {filtered.length} of {allItems.length} catalogue pieces
          </p>
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white p-12 text-center border border-[#15110d]/10">
          <p className="text-lg font-bold text-[#15110d]">No textiles matched your search.</p>
          <p className="mt-1 text-sm text-[#6f685f]">
            Try clearing search keywords or switching category filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filtered.map((item) => {
            const isWishlisted =
              hydrated && wishlist.some((w) => w.productId === item.productId);
            const isSareeDetail = item.kind === "saree" || item.detailRoute.startsWith("/sarees/");
            return (
              <article
                key={item.productId}
                data-testid={`directory-card-${item.productId}`}
                className="flex flex-col justify-between overflow-hidden rounded-3xl bg-white border border-[#15110d]/10 p-3.5 shadow-sm"
              >
                <div>
                  <Link
                    href={isSareeDetail ? item.detailRoute : "/#rail"}
                    className="relative block aspect-[3/4] overflow-hidden rounded-2xl"
                    style={{ background: item.cardBaseHex ?? "#faf8f4" }}
                  >
                    <MediaSlot
                      src={item.image}
                      alt={item.name}
                      material={item.material}
                      skuLabel={item.productId}
                      fallbackLabel={item.name}
                      weaveNote={item.weaveNote ?? item.subtitle}
                      viewType="catalogue-card"
                      dark={Boolean(item.cardBaseHex)}
                      className="h-full w-full !rounded-2xl !border-0"
                      imgClassName="h-full w-full object-contain object-bottom pt-2"
                    />
                  </Link>
                  <div className="mt-3">
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#b8862f]">
                      {item.category} · {item.color}
                    </span>
                    <Link
                      href={isSareeDetail ? item.detailRoute : "/#rail"}
                      className="mt-0.5 block text-base font-bold text-[#15110d] hover:text-[#8e1b2c]"
                    >
                      {item.name}
                    </Link>
                    <p className="mt-1 text-xs text-[#6f685f] line-clamp-2">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#15110d]/8 pt-3">
                  <div>
                    <p className="text-base font-extrabold text-[#15110d]">
                      {formatINR(item.pricePaise)}
                    </p>
                    <p className="text-[10px] text-[#6f685f]">
                      {item.hasSizes ? `Sizes ${item.sizes?.join(", ")}` : "Free size drape"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        toggleWishlist({
                          productId: item.productId,
                          slug: item.slug,
                          name: item.name,
                          category: item.category,
                          pricePaise: item.pricePaise,
                          image: item.image,
                        })
                      }
                      aria-label={`Save ${item.name} to wishlist`}
                      className="icon-circle-btn !w-9 !h-9 text-sm"
                      style={{ color: isWishlisted ? "#8e1b2c" : "#15110d" }}
                    >
                      {isWishlisted ? "♥" : "♡"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickAdd(item)}
                      aria-label={`Add ${item.name} to bag`}
                      data-testid={`directory-add-${item.productId}`}
                      className="icon-circle-btn !w-9 !h-9 !bg-[#8e1b2c] !text-white text-sm"
                    >
                      {pulseId === item.productId ? "✓" : "+"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

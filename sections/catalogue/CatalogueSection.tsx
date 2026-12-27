"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CATALOGUE_SAREES,
  filterCatalogueSarees,
  sortCatalogueSarees,
  type CatalogueSortId,
} from "@/content/catalogue";
import { stageCoordinator } from "@/engine/stage";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";
import { CatalogueToolbar } from "./CatalogueToolbar";
import { SareeProductCard } from "./SareeProductCard";
import { CatalogueEmptyState } from "./CatalogueEmptyState";

/**
 * Signed circular distance so each saree exists once in the DOM and wraps cleanly off-screen.
 */
function shortWrapDist(idx: number, pos: number, total: number): number {
  if (total <= 1) return 0;
  if (total <= 2) return idx - pos;
  let d = idx - pos;
  while (d > total / 2) d -= total;
  while (d < -total / 2) d += total;
  return d;
}

export function CatalogueSection() {
  const hydrated = useAtelierHydrated();
  const filter = useAtelierStore((s) => s.catalogueFilter);
  const setFilter = useAtelierStore((s) => s.setCatalogueFilter);
  const searchQuery = useAtelierStore((s) => s.catalogueQuery);
  const setSearchQuery = useAtelierStore((s) => s.setCatalogueQuery);
  const sortBy = useAtelierStore((s) => s.catalogueSort);
  const setSortBy = useAtelierStore((s) => s.setCatalogueSort);
  const viewMode = useAtelierStore((s) => s.catalogueViewMode);
  const setViewMode = useAtelierStore((s) => s.setCatalogueViewMode);
  const catalogueCenterIndex = useAtelierStore((s) => s.catalogueCenterIndex);
  const setCatalogueCenterIndex = useAtelierStore((s) => s.setCatalogueCenterIndex);
  const saveOriginState = useAtelierStore((s) => s.saveOriginState);
  const addToBag = useAtelierStore((s) => s.addToBag);
  const toggleWishlist = useAtelierStore((s) => s.toggleWishlist);
  const wishlist = useAtelierStore((s) => s.wishlist);

  const [arcPosition, setArcPosition] = useState(catalogueCenterIndex);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [filterTransition, setFilterTransition] = useState(false);
  const [pulseId, setPulseId] = useState<string | null>(null);
  const [viewportW, setViewportW] = useState(1440);
  const [nearViewport, setNearViewport] = useState(false);

  const sectionElRef = useRef<HTMLElement>(null);
  const targetRef = useRef<number>(catalogueCenterIndex);
  const lastCommittedIdxRef = useRef<number>(catalogueCenterIndex);
  const velocityRef = useRef<number>(0);
  const draggingRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    axis: "none" | "x" | "y";
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    axis: "none",
  });

  useEffect(() => {
    const el = sectionElRef.current;
    if (!el) return;
    const onFirstScroll = () => {
      if (window.scrollY > 120) {
        setNearViewport(true);
        window.removeEventListener("scroll", onFirstScroll);
      }
    };
    window.addEventListener("scroll", onFirstScroll, { passive: true });
    if (typeof IntersectionObserver === "undefined") {
      return () => window.removeEventListener("scroll", onFirstScroll);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNearViewport(true);
          window.removeEventListener("scroll", onFirstScroll);
          io.disconnect();
        }
      },
      { rootMargin: "1400px 0px" }
    );
    io.observe(el);
    return () => {
      window.removeEventListener("scroll", onFirstScroll);
      io.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    const el = sectionElRef.current;
    if (!el) return;
    const syncW = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 100) setViewportW(w);
    };
    syncW();
    const ro = new ResizeObserver(syncW);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const filtered = useMemo(() => {
    const matched = filterCatalogueSarees(
      filter.category,
      filter.color,
      filter.priceRange,
      searchQuery
    );
    return sortCatalogueSarees(matched, sortBy);
  }, [filter.category, filter.color, filter.priceRange, searchQuery, sortBy]);

  useEffect(() => {
    if (catalogueCenterIndex === lastCommittedIdxRef.current) return;
    lastCommittedIdxRef.current = catalogueCenterIndex;
    const safeIdx =
      filtered.length > 0
        ? Math.min(Math.max(0, catalogueCenterIndex), filtered.length - 1)
        : 0;
    targetRef.current = safeIdx;
    setArcPosition(safeIdx);
  }, [catalogueCenterIndex, filtered.length]);

  const hasActiveControls =
    filter.category !== "All" ||
    filter.color !== "All" ||
    filter.priceRange !== "All" ||
    searchQuery.trim() !== "" ||
    sortBy !== "featured";

  const resetToMatches = (
    nextFilter: typeof filter,
    nextQuery: string,
    nextSort: CatalogueSortId,
    preserveActive = true
  ) => {
    const currentSafeIdx =
      filtered.length > 0
        ? ((Math.round(arcPosition) % filtered.length) + filtered.length) % filtered.length
        : 0;
    const prevActiveSkuId = preserveActive ? (filtered[currentSafeIdx]?.id ?? null) : null;

    const nextItems = sortCatalogueSarees(
      filterCatalogueSarees(
        nextFilter.category,
        nextFilter.color,
        nextFilter.priceRange,
        nextQuery
      ),
      nextSort
    );
    setFilterTransition(true);
    const isDefault =
      nextFilter.category === "All" &&
      nextFilter.color === "All" &&
      nextFilter.priceRange === "All" &&
      nextQuery.trim() === "" &&
      nextSort === "featured";
    const keptIdx = prevActiveSkuId ? nextItems.findIndex((s) => s.id === prevActiveSkuId) : -1;
    const marigoldIdx = nextItems.findIndex((s) => s.id === "nil-saree-11");
    const startIdx =
      keptIdx >= 0 ? keptIdx : isDefault && marigoldIdx >= 0 ? marigoldIdx : 0;
    targetRef.current = startIdx;
    lastCommittedIdxRef.current = startIdx;
    setArcPosition(startIdx);
    setCatalogueCenterIndex(startIdx);
    window.setTimeout(() => setFilterTransition(false), 280);
  };

  const applyFilterPatch = (patch: Partial<typeof filter>) => {
    const nextFilter = { ...filter, ...patch };
    setFilter(patch);
    resetToMatches(nextFilter, searchQuery, sortBy);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    resetToMatches(filter, value, sortBy);
  };

  const handleSortChange = (nextSort: CatalogueSortId) => {
    setSortBy(nextSort);
    resetToMatches(filter, searchQuery, nextSort);
  };

  const handleResetAll = () => {
    const cleared = { category: "All", color: "All", priceRange: "All" };
    setFilter(cleared);
    setSearchQuery("");
    setSortBy("featured");
    resetToMatches(cleared, "", "featured", false);
  };

  // Smooth inertial settling registered onto unified StageCoordinator clock
  useEffect(() => {
    const el = sectionElRef.current;
    if (!el) return;
    return stageCoordinator.registerDomTicker({
      id: "catalogue-arc",
      element: el,
      tick: (frame) => {
        if (draggingRef.current.active) return;
        const dt = Math.min(0.033, frame.dt);

        if (Math.abs(velocityRef.current) > 0.04) {
          setArcPosition((prev) => {
            const next = prev + velocityRef.current * dt;
            targetRef.current = Math.round(next);
            return next;
          });
          velocityRef.current *= Math.pow(0.05, dt);
        } else {
          setArcPosition((prev) => {
            const diff = targetRef.current - prev;
            if (Math.abs(diff) < 0.002) {
              return prev === targetRef.current ? prev : targetRef.current;
            }
            return prev + diff * Math.min(1, dt * 9);
          });
        }
      },
    });
  }, []);

  const stepArc = (delta: number) => {
    velocityRef.current = 0;
    const totalCount = filtered.length;
    if (totalCount <= 1) return;
    if (totalCount === 2) {
      targetRef.current = Math.max(0, Math.min(1, Math.round(targetRef.current + delta)));
      return;
    }
    const nextPos = Math.round(targetRef.current) + delta;
    targetRef.current = nextPos;
    const normalized = ((nextPos % totalCount) + totalCount) % totalCount;
    lastCommittedIdxRef.current = normalized;
    setCatalogueCenterIndex(normalized);
  };

  // Disable filter choices that would return zero results under remaining active controls
  const getCategoryCount = (cat: string) =>
    filterCatalogueSarees(cat, filter.color, filter.priceRange, searchQuery).length;
  const getColorCount = (col: string) =>
    filterCatalogueSarees(filter.category, col, filter.priceRange, searchQuery).length;
  const getPriceCount = (rangeId: string) =>
    filterCatalogueSarees(filter.category, filter.color, rangeId, searchQuery).length;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, a, select, input")) return;
    draggingRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      axis: "none",
    };
    velocityRef.current = 0;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = draggingRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.lastX;
    const totalDx = e.clientX - d.startX;
    const totalDy = e.clientY - d.startY;
    if (d.axis === "none") {
      if (Math.abs(totalDx) < 8 && Math.abs(totalDy) < 8) return;
      d.axis = Math.abs(totalDx) > Math.abs(totalDy) ? "x" : "y";
    }
    d.lastX = e.clientX;
    if (d.axis !== "x") return;

    const deltaCards = -dx / 270;
    setArcPosition((prev) => {
      const next = prev + deltaCards;
      targetRef.current = Math.round(next);
      return next;
    });
    velocityRef.current = deltaCards * 35;
  };

  const onPointerUp = () => {
    if (!draggingRef.current.active) return;
    draggingRef.current.active = false;
    if (filtered.length > 0) {
      const n = ((Math.round(targetRef.current) % filtered.length) + filtered.length) % filtered.length;
      lastCommittedIdxRef.current = n;
      setCatalogueCenterIndex(n);
    }
  };

  const total = filtered.length;
  const normalizedPos = total > 0 ? ((arcPosition % total) + total) % total : 0;
  const cardPitchPx =
    viewportW >= 1024 ? 448 : viewportW >= 640 ? 360 : Math.max(252, viewportW * 0.78);

  return (
    <section
      ref={sectionElRef}
      aria-label="Find your forever saree"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).tagName === "INPUT" || (e.target as HTMLElement).tagName === "SELECT") {
          return;
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepArc(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          stepArc(1);
        }
      }}
      className="relative z-[2] flex w-full flex-col justify-between overflow-hidden bg-white px-4 pt-14 pb-10 md:px-[var(--gutter)] md:pt-16 md:pb-8 focus:outline-none"
      style={{
        height: viewMode === "arc" ? "max(680px, var(--section-h))" : undefined,
        minHeight: "max(680px, var(--section-h))",
      }}
    >
      <CatalogueToolbar
        filter={filter}
        searchQuery={searchQuery}
        sortBy={sortBy}
        viewMode={viewMode}
        totalFiltered={total}
        hasActiveControls={hasActiveControls}
        getCategoryCount={getCategoryCount}
        getColorCount={getColorCount}
        getPriceCount={getPriceCount}
        onSearchChange={handleSearchChange}
        onFilterPatch={applyFilterPatch}
        onSortChange={handleSortChange}
        onResetAll={handleResetAll}
        onToggleView={() => setViewMode(viewMode === "arc" ? "list" : "arc")}
        onStepArc={stepArc}
      />

      {/* Endless Wheel Arc or Accessible List Grid */}
      {viewMode === "list" ? (
        <div className="min-h-0 flex-1 overflow-y-auto py-4 pr-1">
          <div
            data-testid="catalogue-list-grid"
            className="mx-auto grid w-full max-w-[1680px] grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
          >
            {filtered.length === 0 ? (
              <div className="col-span-full py-6">
                <CatalogueEmptyState query={searchQuery} onReset={handleResetAll} />
              </div>
            ) : (
              filtered.map((saree, idx) => (
                <SareeProductCard
                  key={saree.id}
                  saree={saree}
                  variant="list"
                  loading={nearViewport && idx < 12 ? "eager" : "lazy"}
                  isWishlisted={hydrated && wishlist.some((w) => w.productId === saree.id)}
                  justAdded={pulseId === saree.id}
                  onNavigateOrigin={() =>
                    saveOriginState({
                      sectionId: "catalogue",
                      scrollY: window.scrollY,
                      catalogueFilter: filter,
                      catalogueQuery: searchQuery,
                      catalogueSort: sortBy,
                      catalogueViewMode: viewMode,
                      catalogueIndex: Math.round(normalizedPos),
                    })
                  }
                  onToggleWishlist={() =>
                    toggleWishlist({
                      productId: saree.id,
                      slug: saree.slug,
                      name: saree.name,
                      category: saree.category,
                      pricePaise: saree.pricePaise,
                      image: saree.image,
                    })
                  }
                  onAddToBag={() => {
                    addToBag({
                      uid: saree.id,
                      productId: saree.id,
                      slug: saree.slug,
                      name: saree.name,
                      subtitle: saree.category,
                      sectionSource: "Catalogue",
                      image: saree.image,
                      unitPricePaise: saree.pricePaise,
                    });
                    setPulseId(saree.id);
                    window.setTimeout(() => setPulseId(null), 850);
                  }}
                />
              ))
            )}
          </div>
        </div>
      ) : (
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-visible select-none"
          style={{ touchAction: "pan-y" }}
        >
          {filtered.length === 0 ? (
            <CatalogueEmptyState query={searchQuery} onReset={handleResetAll} />
          ) : (
            <div className="relative h-full min-h-[340px] sm:min-h-[430px] md:min-h-[480px] w-full flex items-center justify-center">
              {filtered.map((saree, idx) => {
                const dist = shortWrapDist(idx, normalizedPos, total);
                const absDist = Math.abs(dist);
                const visible = total <= 5 || absDist <= 2.9;
                if (!visible) return null;

                const isCentered = absDist < 0.45;
                const isHovered = hoveredId === saree.id;
                const xSpacing = total === 1 ? 0 : dist * cardPitchPx;
                const arcDrop = Math.pow(absDist, 1.85) * 32 + (filterTransition ? 20 : 0);
                const rotDeg = dist * 4.4;
                const scale = isHovered
                  ? 1.03
                  : isCentered
                    ? 1
                    : Math.max(0.84, 1 - absDist * 0.055);
                const zIndex = 20 - Math.round(absDist * 4);

                return (
                  <SareeProductCard
                    key={saree.id}
                    saree={saree}
                    variant="arc"
                    isCentered={isCentered}
                    isHovered={isHovered}
                    isWishlisted={hydrated && wishlist.some((w) => w.productId === saree.id)}
                    justAdded={pulseId === saree.id}
                    loading={nearViewport ? "eager" : "lazy"}
                    style={{
                      zIndex,
                      opacity: filterTransition ? 0.45 : absDist > 2.3 ? 0.35 : 1,
                      transform: `translate3d(${xSpacing.toFixed(1)}px, ${arcDrop.toFixed(1)}px, 0) rotate(${rotDeg.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
                    }}
                    onHover={(hovered) => setHoveredId(hovered ? saree.id : null)}
                    onNavigateOrigin={() =>
                      saveOriginState({
                        sectionId: "catalogue",
                        scrollY: window.scrollY,
                        catalogueFilter: filter,
                        catalogueQuery: searchQuery,
                        catalogueSort: sortBy,
                        catalogueViewMode: viewMode,
                        catalogueIndex: Math.round(normalizedPos),
                      })
                    }
                    onToggleWishlist={() =>
                      toggleWishlist({
                        productId: saree.id,
                        slug: saree.slug,
                        name: saree.name,
                        category: saree.category,
                        pricePaise: saree.pricePaise,
                        image: saree.image,
                      })
                    }
                    onAddToBag={() => {
                      addToBag({
                        uid: saree.id,
                        productId: saree.id,
                        slug: saree.slug,
                        name: saree.name,
                        subtitle: saree.category,
                        sectionSource: "Catalogue",
                        image: saree.image,
                        unitPricePaise: saree.pricePaise,
                      });
                      setPulseId(saree.id);
                      window.setTimeout(() => setPulseId(null), 850);
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Archive Count & Mobile Controls */}
      <div className="mx-auto flex w-full max-w-[1680px] items-center justify-between pt-2 text-xs text-[#6f685f] shrink-0">
        <span role="status" aria-live="polite" data-testid="catalogue-count">
          Showing {filtered.length} of {CATALOGUE_SAREES.length} weaves
          {filter.category !== "All" ? ` · ${filter.category}` : ""}
          {filter.color !== "All" ? ` · ${filter.color}` : ""}
          {filter.priceRange !== "All" ? ` · Filtered price` : ""}
          {searchQuery.trim() ? ` · "${searchQuery.trim()}"` : ""}
        </span>
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode(viewMode === "arc" ? "list" : "arc")}
            aria-label="Toggle arc or list view"
            className="rounded-full border border-[#15110d]/15 bg-white px-3 py-1 text-[11px] font-semibold text-[#15110d] cursor-pointer"
          >
            {viewMode === "arc" ? "List" : "Arc"}
          </button>
          {viewMode === "arc" && (
            <>
              <button
                type="button"
                disabled={total <= 1}
                onClick={() => stepArc(-1)}
                aria-label="Previous saree"
                className="icon-circle-btn !w-9 !h-9 disabled:opacity-40 cursor-pointer"
              >
                ←
              </button>
              <button
                type="button"
                disabled={total <= 1}
                onClick={() => stepArc(1)}
                aria-label="Next saree"
                className="icon-circle-btn !w-9 !h-9 disabled:opacity-40 cursor-pointer"
              >
                →
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

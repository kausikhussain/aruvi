"use client";

import React from "react";
import { BRAND } from "@/config/brand";
import {
  SAREE_CATEGORIES,
  SAREE_COLORS,
  SAREE_PRICE_RANGES,
  SAREE_SORT_OPTIONS,
  type CatalogueSortId,
} from "@/content/catalogue";
import type { CatalogueFilterState } from "@/store/atelierStore";

export interface CatalogueToolbarProps {
  filter: CatalogueFilterState;
  searchQuery: string;
  sortBy: CatalogueSortId;
  viewMode: "arc" | "list";
  totalFiltered: number;
  hasActiveControls: boolean;
  getCategoryCount: (cat: string) => number;
  getColorCount: (col: string) => number;
  getPriceCount: (rangeId: string) => number;
  onSearchChange: (value: string) => void;
  onFilterPatch: (patch: Partial<CatalogueFilterState>) => void;
  onSortChange: (sort: CatalogueSortId) => void;
  onResetAll: () => void;
  onToggleView: () => void;
  onStepArc: (delta: number) => void;
}

/**
 * Editorial header, weave filter bar, keyword search, sorting selector, and arc navigation.
 */
export function CatalogueToolbar({
  filter,
  searchQuery,
  sortBy,
  viewMode,
  totalFiltered,
  hasActiveControls,
  getCategoryCount,
  getColorCount,
  getPriceCount,
  onSearchChange,
  onFilterPatch,
  onSortChange,
  onResetAll,
  onToggleView,
  onStepArc,
}: CatalogueToolbarProps) {
  return (
    <div className="mx-auto w-full max-w-[1680px] shrink-0">
      <div className="flex items-end justify-between gap-4 pr-20 md:pr-0">
        <div>
          <span className="atelier-eyebrow">{BRAND.sectionCopy.catalogue.eyebrow}</span>
          <h2 className="atelier-heading mt-1">
            {BRAND.sectionCopy.catalogue.title}{" "}
            <span className="shine-word">{BRAND.sectionCopy.catalogue.lead}</span>
          </h2>
        </div>

        <div className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleView}
            data-testid="catalogue-view-toggle"
            aria-pressed={viewMode === "list"}
            className="rounded-full border border-[#15110d]/15 bg-white px-4 py-2 text-xs font-semibold text-[#15110d] transition hover:border-[#b8862f] cursor-pointer"
          >
            {viewMode === "arc" ? "List view" : "Arc view"}
          </button>
          {viewMode === "arc" && (
            <>
              <button
                type="button"
                disabled={totalFiltered <= 1}
                onClick={() => onStepArc(-1)}
                aria-label="Previous saree in arc"
                className="icon-circle-btn disabled:opacity-40 cursor-pointer"
              >
                ←
              </button>
              <button
                type="button"
                disabled={totalFiltered <= 1}
                onClick={() => onStepArc(1)}
                aria-label="Next saree in arc"
                className="icon-circle-btn disabled:opacity-40 cursor-pointer"
              >
                →
              </button>
            </>
          )}
        </div>
      </div>

      {/* Category Pills + Search / Colour / Price / Sort Controls */}
      <div className="mt-2.5 md:mt-3.5 flex flex-col xl:flex-row xl:flex-wrap xl:items-center justify-between gap-2">
        <div
          className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none max-w-full"
          role="group"
          aria-label="Filter by saree weave category"
        >
          {SAREE_CATEGORIES.map((cat) => {
            const count = getCategoryCount(cat);
            const active = filter.category === cat;
            return (
              <button
                key={cat}
                type="button"
                disabled={count === 0 && !active}
                onClick={() => onFilterPatch({ category: cat })}
                aria-pressed={active}
                data-testid={`cat-filter-${cat.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                className="shrink-0 rounded-full px-3 2xl:px-3.5 py-1.5 text-xs 2xl:text-sm font-medium transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{
                  minHeight: 34,
                  background: active ? "#8e1b2c" : "transparent",
                  color: active ? "#ffffff" : "#15110d",
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 md:flex md:items-center gap-1.5 2xl:gap-2 shrink-0">
          {/* Compact Search by Name or SKU */}
          <div className="relative col-span-1 shrink-0">
            <label className="sr-only" htmlFor="catalogue-search-input">
              Search sarees by name or SKU
            </label>
            <input
              id="catalogue-search-input"
              data-testid="catalogue-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, SKU"
              className="h-9 md:h-10 w-full md:w-[172px] 2xl:w-[188px] rounded-full border border-[#15110d]/15 bg-white pl-3.5 pr-7 text-xs text-[#15110d] placeholder:text-[#6f685f] focus:border-[#b8862f] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear catalogue search"
                data-testid="catalogue-search-clear"
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-[#6f685f] hover:text-[#15110d] cursor-pointer"
              >
                ×
              </button>
            )}
          </div>

          <label className="sr-only" htmlFor="catalogue-color-select">
            Filter by colour
          </label>
          <select
            id="catalogue-color-select"
            value={filter.color}
            onChange={(e) => onFilterPatch({ color: e.target.value })}
            data-testid="catalogue-color-select"
            className="h-9 md:h-10 w-full md:w-auto shrink-0 rounded-full border border-[#15110d]/15 bg-white px-3 2xl:px-4 text-xs 2xl:text-sm font-medium text-[#15110d] cursor-pointer focus:border-[#b8862f] focus:outline-none"
          >
            {SAREE_COLORS.map((col) => {
              const count = getColorCount(col);
              return (
                <option key={col} value={col} disabled={count === 0}>
                  {col === "All" ? "Colour" : `${col} (${count})`}
                </option>
              );
            })}
          </select>

          <label className="sr-only" htmlFor="catalogue-price-select">
            Filter by price range
          </label>
          <select
            id="catalogue-price-select"
            value={filter.priceRange}
            onChange={(e) => onFilterPatch({ priceRange: e.target.value })}
            data-testid="catalogue-price-select"
            className="h-9 md:h-10 w-full md:w-auto shrink-0 rounded-full border border-[#15110d]/15 bg-white px-3 2xl:px-4 text-xs 2xl:text-sm font-medium text-[#15110d] cursor-pointer focus:border-[#b8862f] focus:outline-none"
          >
            {SAREE_PRICE_RANGES.map((range) => {
              const count = getPriceCount(range.id);
              return (
                <option key={range.id} value={range.id} disabled={count === 0}>
                  {range.id === "All" ? "Price" : `${range.label} (${count})`}
                </option>
              );
            })}
          </select>

          <label className="sr-only" htmlFor="catalogue-sort-select">
            Sort sarees
          </label>
          <select
            id="catalogue-sort-select"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as CatalogueSortId)}
            data-testid="catalogue-sort-select"
            className="h-9 md:h-10 w-full md:w-auto shrink-0 rounded-full border border-[#15110d]/15 bg-white px-3 2xl:px-4 text-xs 2xl:text-sm font-medium text-[#15110d] cursor-pointer focus:border-[#b8862f] focus:outline-none"
          >
            {SAREE_SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.id === "featured" ? "Sort: Featured" : opt.label}
              </option>
            ))}
          </select>

          {hasActiveControls && (
            <button
              type="button"
              onClick={onResetAll}
              data-testid="catalogue-clear-filters"
              className="col-span-2 md:col-span-1 h-9 md:h-10 shrink-0 rounded-full border border-[#8e1b2c]/30 bg-[#8e1b2c]/5 px-3 text-xs font-semibold text-[#8e1b2c] transition hover:bg-[#8e1b2c] hover:text-white cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

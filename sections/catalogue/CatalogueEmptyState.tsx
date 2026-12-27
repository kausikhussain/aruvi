"use client";

import React from "react";

interface CatalogueEmptyStateProps {
  query?: string;
  onReset: () => void;
}

/**
 * Calm brand-consistent empty state when search or filter combinations match zero weaves.
 */
export function CatalogueEmptyState({ query, onReset }: CatalogueEmptyStateProps) {
  return (
    <div
      data-testid="catalogue-empty-state"
      className="flex flex-col items-center justify-center rounded-3xl border border-[#15110d]/10 bg-[#faf8f4] px-6 py-12 text-center"
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#b8862f]">
        Archive Filter
      </p>
      <p className="mt-1.5 text-lg font-bold text-[#15110d]">
        {query?.trim()
          ? `No weaves found matching "${query.trim()}".`
          : "No sarees match those filters."}
      </p>
      <p className="mt-1 max-w-sm text-xs text-[#6f685f]">
        Clear your search or filter selections to return to all 42 catalogue weaves.
      </p>
      <button
        type="button"
        onClick={onReset}
        data-testid="catalogue-empty-reset"
        className="pill-btn pill-btn--kumkum mt-4"
      >
        <span>Reset filters</span>
        <span className="pill-btn__circle">↺</span>
      </button>
    </div>
  );
}

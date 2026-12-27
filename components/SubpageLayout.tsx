"use client";

import React from "react";
import Link from "next/link";
import { BRAND } from "@/config/brand";
import { AruviCrest } from "./AruviCrest";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";

export function SubpageLayout({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  const hydrated = useAtelierHydrated();
  const bag = useAtelierStore((s) => s.bag);
  const wishlist = useAtelierStore((s) => s.wishlist);
  const setBagOpen = useAtelierStore((s) => s.setBagOpen);
  const setWishlistOpen = useAtelierStore((s) => s.setWishlistOpen);

  const bagCount = hydrated ? bag.reduce((s, i) => s + i.quantity, 0) : 0;
  const wishlistCount = hydrated ? wishlist.length : 0;

  return (
    <div className="min-h-screen bg-[#faf8f4] text-[#15110d] pb-20">
      <header className="sticky top-0 z-30 border-b border-[#15110d]/10 bg-white/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 md:px-8">
          <Link href="/" className="flex items-center gap-3">
            <AruviCrest size="badge" />
            <span className="hidden sm:inline text-xs font-medium text-[#6f685f]">
              ← Back to Store
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWishlistOpen(true)}
              aria-label={`Open wishlist (${wishlistCount})`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#15110d]/15 bg-white text-sm cursor-pointer"
            >
              ♡
              {wishlistCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#8e1b2c] px-1 text-[10px] font-bold text-white">
                  {wishlistCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setBagOpen(true)}
              aria-label={`Open bag (${bagCount})`}
              data-testid="nav-bag-btn"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#15110d]/15 bg-white text-sm cursor-pointer"
            >
              🛍
              {bagCount > 0 && (
                <span
                  data-testid="nav-bag-count"
                  className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#8e1b2c] px-1 text-[10px] font-bold text-white"
                >
                  {bagCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 md:px-8 md:py-14">
        <span className="atelier-eyebrow">{eyebrow}</span>
        <h1 className="atelier-heading mt-2 text-3xl md:text-5xl">{title}</h1>
        <div className="mt-8">{children}</div>
        <p className="mt-12 border-t border-[#15110d]/10 pt-5 text-xs text-[#6f685f]">
          {BRAND.copyrightLine}
        </p>
      </main>
    </div>
  );
}

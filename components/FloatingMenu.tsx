"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BRAND } from "@/config/brand";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";
import { AruviCrest } from "./AruviCrest";

export interface FloatingMenuProps {
  crestTargetRef?: React.RefObject<HTMLDivElement | null>;
}

export function FloatingMenu({ crestTargetRef }: FloatingMenuProps) {
  const hydrated = useAtelierHydrated();
  const bag = useAtelierStore((s) => s.bag);
  const wishlist = useAtelierStore((s) => s.wishlist);
  const bagOpen = useAtelierStore((s) => s.bagOpen);
  const wishlistOpen = useAtelierStore((s) => s.wishlistOpen);
  const activeSection = useAtelierStore((s) => s.activeSection);
  const lastFeedback = useAtelierStore((s) => s.lastFeedback);
  const setBagOpen = useAtelierStore((s) => s.setBagOpen);
  const setWishlistOpen = useAtelierStore((s) => s.setWishlistOpen);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [capsuleReady, setCapsuleReady] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [badgeJump, setBadgeJump] = useState(false);
  const [pillRect, setPillRect] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });

  const navListRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const progressBarRef = useRef<HTMLSpanElement>(null);
  const lastScrollY = useRef(0);

  const bagCount = hydrated ? bag.reduce((sum, item) => sum + item.quantity, 0) : 0;
  const wishlistCount = hydrated ? wishlist.length : 0;

  // Bounce bag badge cleanly on addition without sliding the header bar mid-interaction
  useEffect(() => {
    if (!lastFeedback) return;
    const raf = requestAnimationFrame(() => {
      setBadgeJump(true);
    });
    const t = window.setTimeout(() => setBadgeJump(false), 520);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [lastFeedback]);

  useEffect(() => {
    const t = window.setTimeout(() => setCapsuleReady(hidden), hidden ? 240 : 0);
    return () => window.clearTimeout(t);
  }, [hidden]);
  const showCapsule = hidden && capsuleReady;

  // Hide on scroll down, return on scroll up, never hide near top or when focused
  useEffect(() => {
    let rafId: number | null = null;
    const syncScroll = () => {
      rafId = null;
      const y = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, y / max));
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }

      const delta = y - lastScrollY.current;
      if (Math.abs(delta) < 10) return;

      if (y < 90 || delta < 0 || focusInside || bagOpen || wishlistOpen || mobileMenuOpen) {
        setHidden((prev) => (prev ? false : prev));
      } else if (delta > 12) {
        setHidden((prev) => (prev ? prev : true));
      }
      lastScrollY.current = y;
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(syncScroll);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    syncScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [focusInside, bagOpen, wishlistOpen, mobileMenuOpen]);

  // Position sliding gold indicator pill on active or hovered link
  useEffect(() => {
    const targetId = hoveredId ?? activeSection;
    const container = navListRef.current;
    const linkEl = linkRefs.current[targetId];
    if (!container || !linkEl) return;

    const cRect = container.getBoundingClientRect();
    const lRect = linkEl.getBoundingClientRect();
    setPillRect({
      left: lRect.left - cRect.left,
      width: lRect.width,
      opacity: 1,
    });
  }, [hoveredId, activeSection]);

  // Recompute pill on resize
  useEffect(() => {
    const onResize = () => {
      const targetId = hoveredId ?? activeSection;
      const container = navListRef.current;
      const linkEl = linkRefs.current[targetId];
      if (!container || !linkEl) return;
      const cRect = container.getBoundingClientRect();
      const lRect = linkEl.getBoundingClientRect();
      setPillRect({
        left: lRect.left - cRect.left,
        width: lRect.width,
        opacity: 1,
      });
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, [hoveredId, activeSection]);

  return (
    <>
      <header
        className="fixed left-0 right-0 z-40 flex justify-center pointer-events-none"
        style={{
          top: "var(--nav-top)",
          transform: hidden ? "translate3d(0, -140%, 0)" : "translate3d(0, 0, 0)",
          transition: "transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        onFocusCapture={() => {
          setFocusInside(true);
          setHidden(false);
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setFocusInside(false);
          }
        }}
      >
        <nav
          aria-label="Primary navigation"
          className="pointer-events-auto relative flex items-center justify-between gap-2 rounded-full px-3 md:px-4 shadow-2xl"
          style={{
            width: "min(94vw, 1488px)",
            height: "var(--nav-h)",
            background: "rgba(38, 18, 18, 0.9)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            border: "1px solid rgba(226, 182, 92, 0.48)",
            boxShadow: "0 14px 40px rgba(21, 10, 12, 0.28)",
          }}
        >
          {/* Scroll-progress fine gold thread along bottom rim */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-6 right-6 h-[2px] overflow-hidden rounded-full bg-white/10"
          >
            <span
              ref={progressBarRef}
              className="block h-full w-full origin-left bg-gradient-to-r from-[#b8862f] via-[#e2b65c] to-[#b8862f]"
              style={{
                transform: "scaleX(0)",
                willChange: "transform",
              }}
            />
          </span>

          {/* Brand Crest Anchor */}
          <a
            href="#hero"
            aria-label={`${BRAND.name} Home`}
            className="flex items-center shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-[#e2b65c]"
          >
            <div ref={crestTargetRef} className="flex items-center">
              <AruviCrest size="badge" />
            </div>
          </a>

          {/* Desktop Navigation Links + Sliding Gold Pill */}
          <div
            ref={navListRef}
            className="relative hidden lg:flex items-center gap-0.5 px-1"
            onMouseLeave={() => setHoveredId(null)}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full"
              style={{
                height: 34,
                left: pillRect.left,
                width: pillRect.width,
                opacity: pillRect.opacity,
                background: "linear-gradient(135deg, #e7c068 0%, #c69135 100%)",
                boxShadow: "0 4px 14px rgba(226, 182, 92, 0.35)",
                transition:
                  "left 0.38s cubic-bezier(0.16, 1, 0.3, 1), width 0.38s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease",
              }}
            />
            {BRAND.navLinks.map((link) => {
              const isHighlighted = (hoveredId ?? activeSection) === link.id;
              return (
                <a
                  key={link.id}
                  ref={(el) => {
                    linkRefs.current[link.id] = el;
                  }}
                  href={link.href}
                  onMouseEnter={() => setHoveredId(link.id)}
                  onFocus={() => setHoveredId(link.id)}
                  onBlur={() => setHoveredId(null)}
                  className="relative z-10 inline-flex items-center justify-center rounded-full px-3 py-2 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#e2b65c]"
                  style={{
                    color: isHighlighted ? "#15110d" : "#f7efe4",
                    minHeight: 36,
                  }}
                >
                  {link.label}
                </a>
              );
            })}
          </div>

          {/* Actions: Wishlist, Bag, Visit the Store / Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setWishlistOpen(true)}
              aria-label={`Open wishlist (${wishlistCount} items)`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#e2b65c]/45 bg-white/10 text-[#faf5ed] transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-[#e2b65c] cursor-pointer"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M12 20.5s-7-4.7-9.2-8.7C1 8.5 2.9 4.5 6.8 4.5c2.2 0 4 1.2 5.2 2.9 1.2-1.7 3-2.9 5.2-2.9 3.9 0 5.8 4 4 7.3-2.2 4-9.2 8.7-9.2 8.7Z" />
              </svg>
              {wishlistCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e2b65c] px-1 text-[10px] font-bold text-[#15110d]">
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setBagOpen(true)}
              aria-label={`Open shopping bag (${bagCount} items)`}
              data-testid={showCapsule ? undefined : "nav-bag-btn"}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#e2b65c]/45 bg-white/10 text-[#faf5ed] transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-[#e2b65c] cursor-pointer"
              style={{
                transform: badgeJump ? "scale(1.16)" : "scale(1)",
                transition: "transform 0.35s cubic-bezier(0.22, 1.4, 0.36, 1)",
              }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M6 7h12l1 13H5L6 7Z" />
                <path d="M9 7V5a3 3 0 0 1 6 0v2" />
              </svg>
              {bagCount > 0 && (
                <span
                  data-testid={showCapsule ? undefined : "nav-bag-count"}
                  className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e2b65c] px-1 text-[10px] font-bold text-[#15110d]"
                >
                  {bagCount}
                </span>
              )}
            </button>

            <Link
              href={BRAND.visitStoreHref}
              className="hidden sm:inline-flex items-center gap-2 rounded-full bg-[#8e1b2c] px-4 py-1.5 text-[13px] font-semibold text-white border border-[#e2b65c]/60 transition hover:bg-[#731422] focus-visible:outline-2 focus-visible:outline-[#e2b65c]"
              style={{ minHeight: 40 }}
            >
              <span>Visit the Store</span>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#8e1b2c]">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Open menu"
              className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-full border border-[#e2b65c]/45 bg-white/10 text-[#faf5ed] focus-visible:outline-2 focus-visible:outline-[#e2b65c] cursor-pointer"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {mobileMenuOpen ? (
                  <path d="M6 6l12 12M18 6L6 18" />
                ) : (
                  <path d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>
          </div>
        </nav>
      </header>

      {/* Subtle Persistent Bag & Wishlist Capsule mounted cleanly after header slides up */}
      {showCapsule && (
        <div
          className="fixed right-3 top-3 md:right-auto md:left-1/2 md:-translate-x-1/2 md:top-3.5 z-40 flex items-center gap-1.5 rounded-full px-2.5 py-1 shadow-xl"
          style={{
            background: "rgba(38, 18, 18, 0.92)",
            border: "1px solid rgba(226, 182, 92, 0.55)",
            backdropFilter: "blur(10px)",
          }}
        >
          <button
            type="button"
            onClick={() => setWishlistOpen(true)}
            aria-label={`Open wishlist (${wishlistCount} items)`}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-[#faf5ed] cursor-pointer"
          >
            ♡
            {wishlistCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e2b65c] px-1 text-[10px] font-bold text-[#15110d]">
                {wishlistCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setBagOpen(true)}
            aria-label={`Open shopping bag (${bagCount} items)`}
            data-testid="nav-bag-btn"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#8e1b2c] text-white cursor-pointer"
            style={{
              transform: badgeJump ? "scale(1.16)" : "scale(1)",
              transition: "transform 0.35s cubic-bezier(0.22, 1.4, 0.36, 1)",
            }}
          >
            🛍
            {bagCount > 0 && (
              <span
                data-testid="nav-bag-count"
                className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e2b65c] px-1 text-[10px] font-bold text-[#15110d]"
              >
                {bagCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Mobile Full Navigation Sheet */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[#1b0b0f]/96 px-6 py-8 text-[#faf5ed] backdrop-blur-md lg:hidden"
        >
          <div className="flex items-center justify-between">
            <AruviCrest size="badge" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#e2b65c]/50 text-white cursor-pointer"
            >
              ✕
            </button>
          </div>

          <ul className="my-auto grid grid-cols-1 gap-3 py-6">
            {BRAND.navLinks.map((link, idx) => (
              <li key={link.id}>
                <a
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between border-b border-white/10 py-2.5 text-2xl font-bold tracking-tight text-white hover:text-[#e2b65c]"
                >
                  <span>{link.label}</span>
                  <span className="text-xs font-normal text-[#e2b65c]">
                    0{idx + 1}
                  </span>
                </a>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
            <Link
              href={BRAND.visitStoreHref}
              onClick={() => setMobileMenuOpen(false)}
              className="pill-btn pill-btn--kumkum"
            >
              <span>Visit the Store</span>
              <span className="pill-btn__circle">→</span>
            </Link>
            <span className="text-xs text-white/60">{BRAND.demoDisclosure}</span>
          </div>
        </div>
      )}
    </>
  );
}

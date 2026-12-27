"use client";

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { BRAND } from "@/config/brand";
import { FILM_REELS } from "@/content/films";
import type { FilmReel } from "@/content/schemas";
import { isApprovedMediaPath } from "@/content/shotRequests";
import { MediaSlot } from "@/components/MediaSlot";
import { formatINR } from "@/lib/pricing";
import { versionedMediaUrl } from "@/lib/mediaVersion";
import { useAtelierStore } from "@/store/atelierStore";

function wrapDistance(idx: number, current: number, total: number): number {
  let d = idx - current;
  while (d > total / 2) d -= total;
  while (d < -total / 2) d += total;
  return d;
}

const emptyConnSubscribe = () => () => {};
function readSaveDataPref(): boolean {
  if (typeof navigator === "undefined") return false;
  return Boolean(
    (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  );
}

export function FilmsSection() {
  const addToBag = useAtelierStore((s) => s.addToBag);
  const globalPaused = useAtelierStore((s) => s.globalPaused);
  const saveDataPref = useSyncExternalStore(
    emptyConnSubscribe,
    readSaveDataPref,
    () => false
  );

  const [centerIndex, setCenterIndex] = useState(1);
  const [stripPaused, setStripPaused] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [storyPaused, setStoryPaused] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [storyProgress, setStoryProgress] = useState(0);
  const [inView, setInView] = useState(false);
  const [addedPulse, setAddedPulse] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const previewVideoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const fullVideoRef = useRef<HTMLVideoElement | null>(null);
  const storyModalRef = useRef<HTMLDivElement | null>(null);
  const cardDomRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastReelTriggerRef = useRef<HTMLElement | null>(null);
  const wasStoryOpenRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const pullStartY = useRef<number | null>(null);

  const openStoryModal = useCallback((reelId?: string) => {
    lastReelTriggerRef.current =
      (reelId ? cardDomRefs.current[reelId] : null) ??
      (typeof document !== "undefined" && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    setStoryProgress(0);
    setStoryOpen(true);
    setStoryPaused(false);
  }, []);

  const closeStoryModal = useCallback(() => {
    const vid = fullVideoRef.current;
    if (vid) {
      vid.pause();
      vid.removeAttribute("src");
      vid.load();
    }
    setVideoError(null);
    setStoryOpen(false);
  }, []);

  useEffect(() => {
    if (storyOpen) {
      wasStoryOpenRef.current = true;
      return;
    }
    if (wasStoryOpenRef.current) {
      wasStoryOpenRef.current = false;
      const trigger = lastReelTriggerRef.current;
      lastReelTriggerRef.current = null;
      trigger?.focus();
    }
  }, [storyOpen]);

  const activeReel: FilmReel = FILM_REELS[centerIndex] ?? FILM_REELS[0]!;

  // Track section visibility so previews only run when in view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Gentle auto-drift between reels while not paused and story closed
  useEffect(() => {
    if (stripPaused || globalPaused || saveDataPref || storyOpen || !inView) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setCenterIndex((i) => (i + 1) % FILM_REELS.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [globalPaused, saveDataPref, stripPaused, storyOpen, inView]);

  // Play ONLY the small muted preview near center; pause all others
  useEffect(() => {
    for (let i = 0; i < FILM_REELS.length; i++) {
      const reel = FILM_REELS[i]!;
      const vid = previewVideoRefs.current[reel.id];
      if (!vid) continue;
      const dist = Math.abs(wrapDistance(i, centerIndex, FILM_REELS.length));
      if (inView && !storyOpen && dist <= 1 && !stripPaused && !globalPaused && !saveDataPref) {
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    }
  }, [centerIndex, globalPaused, inView, saveDataPref, storyOpen, stripPaused]);

  // Fullscreen story soundscape (gentle harmonic drone only when real footage audio isn't present)
  useEffect(() => {
    const hasRealVideo = isApprovedMediaPath(activeReel.fullVideo);
    if (!storyOpen || soundMuted || storyPaused || hasRealVideo) {
      try {
        oscRef.current?.stop();
      } catch {
        // ignore
      }
      oscRef.current = null;
      if (!storyOpen && audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      return;
    }

    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = audioCtxRef.current ?? new Ctx();
      audioCtxRef.current = ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const freqs = [196, 220, 246.94, 261.63, 293.66];
      osc.type = "sine";
      osc.frequency.value = freqs[centerIndex % freqs.length]!;
      gain.gain.value = 0.025;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      oscRef.current = osc;
    } catch {
      // Autoplay audio blocked cleanly
    }

    return () => {
      try {
        oscRef.current?.stop();
      } catch {
        // ignore
      }
      oscRef.current = null;
    };
  }, [storyOpen, soundMuted, storyPaused, centerIndex, activeReel.fullVideo]);

  // Sync play/pause directly to modal HTMLVideoElement when real stream is loaded
  useEffect(() => {
    const vid = fullVideoRef.current;
    if (!storyOpen || !vid || !isApprovedMediaPath(activeReel.fullVideo)) return;
    if (storyPaused) {
      vid.pause();
    } else {
      vid.play().catch(() => {});
    }
  }, [storyOpen, storyPaused, activeReel.id, activeReel.fullVideo]);

  // Story progress bar ticker + Escape close + focus trap & restoration
  useEffect(() => {
    if (!storyOpen) return;
    const modalEl = storyModalRef.current;
    const focusTimer = requestAnimationFrame(() => {
      const closeBtn = modalEl?.querySelector<HTMLElement>('[data-testid="film-story-close"]');
      closeBtn?.focus();
    });

    const hasRealVideo = isApprovedMediaPath(activeReel.fullVideo);
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (hasRealVideo || storyPaused) return;
      const p = Math.min(1, (now - start) / 6000);
      setStoryProgress(p);
      if (p >= 1) {
        setStoryProgress(0);
        setCenterIndex((i) => (i + 1) % FILM_REELS.length);
      }
    };
    if (!hasRealVideo) {
      raf = requestAnimationFrame(tick);
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeStoryModal();
        return;
      }
      if (e.key === "Tab" && modalEl) {
        const focusables = Array.from(
          modalEl.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length > 0) {
          const first = focusables[0]!;
          const last = focusables[focusables.length - 1]!;
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
            return;
          }
          if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
            return;
          }
        }
      }
      if (e.key === "ArrowRight") setCenterIndex((i) => (i + 1) % FILM_REELS.length);
      if (e.key === "ArrowLeft")
        setCenterIndex((i) => (i - 1 + FILM_REELS.length) % FILM_REELS.length);
      if (e.key === " ") {
        e.preventDefault();
        setStoryPaused((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(focusTimer);
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
    };
  }, [storyOpen, storyPaused, centerIndex, closeStoryModal, activeReel.fullVideo]);

  const handleAddReelSaree = () => {
    addToBag({
      uid: activeReel.linkedProductId,
      productId: activeReel.linkedProductId,
      slug: activeReel.linkedProductSlug,
      name: activeReel.linkedProductName,
      subtitle: `${activeReel.fabricLabel} · Featured in ${activeReel.title}`,
      sectionSource: "Films",
      image: activeReel.posterImage,
      unitPricePaise: activeReel.linkedPricePaise,
    });
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1100);
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Silk that moves — Atelier Reels"
      className="relative z-[2] flex w-full flex-col justify-between overflow-hidden bg-white px-4 pt-8 pb-6 md:px-[var(--gutter)] md:pt-14 md:pb-7"
      style={{ height: "var(--section-h)", minHeight: 590 }}
    >
      {/* Header */}
      <div className="mx-auto flex w-full max-w-[1680px] flex-col md:flex-row md:items-end justify-between gap-3 shrink-0">
        <div>
          <span className="atelier-eyebrow">{BRAND.sectionCopy.films.eyebrow}</span>
          <h2 className="atelier-heading mt-1.5">
            {BRAND.sectionCopy.films.title}{" "}
            <span className="shine-word">{BRAND.sectionCopy.films.lead}</span>
          </h2>
        </div>

        <div className="flex flex-col md:items-end gap-2">
          <p className="max-w-md text-xs sm:text-sm text-[#6f685f] md:text-right">
            {BRAND.sectionCopy.films.note}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setCenterIndex((i) => (i - 1 + FILM_REELS.length) % FILM_REELS.length)
              }
              aria-label="Previous film reel"
              className="icon-circle-btn !w-10 !h-10"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => setStripPaused((p) => !p)}
              aria-label={stripPaused ? "Play strip motion" : "Pause strip motion"}
              aria-pressed={stripPaused}
              className="icon-circle-btn !w-10 !h-10 !bg-[#15110d] !text-white"
            >
              {stripPaused ? "▶" : "❚❚"}
            </button>
            <button
              type="button"
              onClick={() => setCenterIndex((i) => (i + 1) % FILM_REELS.length)}
              aria-label="Next film reel"
              className="icon-circle-btn !w-10 !h-10"
            >
              ›
            </button>
          </div>
        </div>
      </div>

      {/* Drifting 9:16 Reels Strip (~360x635 center at 1080p, vivid side cards, zero pastel washout) */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        {FILM_REELS.map((reel, idx) => {
          const dist = wrapDistance(idx, centerIndex, FILM_REELS.length);
          const abs = Math.abs(dist);
          const isCenter = dist === 0;
          const xPx = dist * 355;
          const scale = isCenter ? 1 : abs === 1 ? 0.88 : 0.76;
          const rotY = dist * -11;
          const shade = isCenter ? 1 : abs === 1 ? 0.92 : 0.78;
          const zIndex = 20 - abs * 4;
          const hasApprovedPreview = isApprovedMediaPath(reel.previewVideo);

          return (
            <button
              key={reel.id}
              ref={(el) => {
                cardDomRefs.current[reel.id] = el;
              }}
              type="button"
              onClick={() => {
                if (isCenter) {
                  openStoryModal(reel.id);
                } else {
                  setCenterIndex(idx);
                }
              }}
              aria-label={
                isCenter
                  ? `Play ${reel.title} full screen`
                  : `Center ${reel.title}`
              }
              data-testid={`film-card-${reel.id}`}
              className="absolute h-[82%] max-h-[625px] aspect-[9/16] rounded-[22px] overflow-hidden shadow-[0_22px_50px_rgba(21,17,13,0.22)] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#b8862f]"
              style={{
                zIndex,
                opacity: shade,
                transform: `translate3d(${xPx}px, ${abs * 10}px, 0) perspective(900px) rotateY(${rotY}deg) scale(${scale})`,
              }}
            >
              {/* Genuine approved poster or honest calibrated shoot slate tucked above play circle and titles */}
              <MediaSlot
                src={reel.posterImage}
                alt={reel.title}
                skuLabel={reel.linkedProductId}
                fallbackLabel={reel.title}
                viewType="film-poster"
                loading={abs <= 1 ? "eager" : "lazy"}
                dark
                compactTopAlign
                className="h-full w-full !rounded-none !border-0"
                imgClassName="h-full w-full object-cover"
              />
              {inView && abs <= 1 && !saveDataPref && hasApprovedPreview && (
                <video
                  ref={(el) => {
                    previewVideoRefs.current[reel.id] = el;
                  }}
                  poster={versionedMediaUrl(reel.posterImage)}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  className="absolute inset-0 h-full w-full object-cover"
                >
                  <source src={versionedMediaUrl(reel.previewVideo.replace(/\.webm$/, ".mp4"))} type="video/mp4" />
                  <source src={versionedMediaUrl(reel.previewVideo)} type="video/webm" />
                </video>
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-transparent to-black/30" />

              {/* Top Reel Pill & Duration */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-[11px] font-semibold text-white">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: isCenter ? "#e0584c" : "#e2b65c" }}
                  />
                  {reel.reelNumber}
                </span>
                <span className="rounded-full bg-black/45 px-2 py-0.5 tabular-nums">
                  {reel.durationLabel}
                </span>
              </div>

              {/* Center Play Icon placed cleanly in lower-middle clearance on shoot slate cards */}
              {isCenter && (
                <div
                  className={`pointer-events-none absolute inset-x-0 flex items-center justify-center ${
                    isApprovedMediaPath(reel.posterImage) ? "inset-y-0" : "bottom-[26%]"
                  }`}
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/92 text-[#15110d] text-xl shadow-xl transition-transform hover:scale-105">
                    ▶
                  </span>
                </div>
              )}

              {/* Bottom Title & Place */}
              <div className="absolute inset-x-0 bottom-0 p-4 text-left text-white">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#e2b65c]">
                  {reel.fabricLabel}
                </p>
                <p className="mt-0.5 text-lg sm:text-xl font-extrabold leading-tight">
                  {reel.title}
                </p>
                <p className="mt-0.5 text-xs text-white/78">{reel.place}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Fullscreen Vertical Story Player */}
      {storyOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={storyModalRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Playing ${activeReel.title}`}
            data-testid="film-story-modal"
            onPointerDown={(e) => {
              pullStartY.current = e.clientY;
            }}
            onPointerUp={(e) => {
              if (pullStartY.current !== null && e.clientY - pullStartY.current > 90) {
                closeStoryModal();
              }
              pullStartY.current = null;
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0608]/96 p-2 sm:p-6"
          >
          <div className="relative h-full max-h-[92vh] w-full max-w-[460px] overflow-hidden rounded-[26px] bg-black shadow-2xl border border-[#e2b65c]/30">
            <MediaSlot
              src={activeReel.posterImage}
              alt=""
              skuLabel={activeReel.linkedProductId}
              fallbackLabel={activeReel.title}
              viewType="film-poster"
              dark
              className="h-full w-full !rounded-none !border-0"
              imgClassName="h-full w-full object-cover"
            />
            {isApprovedMediaPath(activeReel.fullVideo) && videoError !== activeReel.id ? (
              <video
                ref={fullVideoRef}
                key={activeReel.id}
                data-testid="film-story-video"
                poster={versionedMediaUrl(activeReel.posterImage)}
                autoPlay
                loop
                playsInline
                muted={soundMuted}
                onTimeUpdate={(e) => {
                  const vid = e.currentTarget;
                  if (Number.isFinite(vid.duration) && vid.duration > 0) {
                    setStoryProgress(Math.min(1, vid.currentTime / vid.duration));
                  }
                }}
                onError={() => setVideoError(activeReel.id)}
                className="relative h-full w-full object-cover"
              >
                <source src={versionedMediaUrl(activeReel.fullVideo.replace(/\.webm$/, ".mp4"))} type="video/mp4" />
                <source src={versionedMediaUrl(activeReel.fullVideo)} type="video/webm" />
                <track
                  kind="captions"
                  srcLang="en"
                  label="English"
                  default
                  src={`/api/films/${activeReel.id}/captions`}
                />
              </video>
            ) : !isApprovedMediaPath(activeReel.fullVideo) ? (
              <div
                data-testid="film-video-shoot-required"
                className="relative flex h-full w-full flex-col items-center justify-center bg-black/70 p-6 text-center text-white"
              >
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e2b65c]">
                  9:16 Film Asset Pending
                </span>
                <p className="mt-2 text-lg font-extrabold">{activeReel.title}</p>
                <p className="mt-1 max-w-xs text-xs text-white/80">
                  Real vertical film footage ({activeReel.durationLabel}) required for commercial stream playback; product details below are verified and shoppable.
                </p>
              </div>
            ) : (
              <div
                data-testid="film-playback-error"
                className="relative flex h-full w-full flex-col items-center justify-center bg-black/75 p-6 text-center text-white"
              >
                <p className="text-sm font-semibold">Stream temporarily unavailable</p>
                <p className="mt-1 text-xs text-white/75">
                  Showing editorial poster still for {activeReel.title}.
                </p>
                <button
                  type="button"
                  onClick={() => setVideoError(null)}
                  className="pill-btn pill-btn--paper mt-4 text-xs"
                >
                  <span>Retry playback</span>
                  <span className="pill-btn__circle">↻</span>
                </button>
              </div>
            )}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/88 via-transparent to-black/55" />

            {/* Top Story Progress Bars & Seek Slider */}
            <div className="absolute top-3 left-3 right-3 z-20 flex flex-col gap-2">
              <div className="grid grid-cols-5 gap-1.5">
                {FILM_REELS.map((r, i) => (
                  <div key={r.id} className="h-1 overflow-hidden rounded-full bg-white/30">
                    <div
                      className="h-full bg-[#e2b65c]"
                      style={{
                        width:
                          i < centerIndex
                            ? "100%"
                            : i === centerIndex
                            ? `${Math.round(storyProgress * 100)}%`
                            : "0%",
                      }}
                    />
                  </div>
                ))}
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(storyProgress * 100)}
                aria-label="Seek film position"
                data-testid="film-story-seek"
                onChange={(e) => {
                  const pct = Number(e.target.value) / 100;
                  setStoryProgress(pct);
                  const vid = fullVideoRef.current;
                  if (vid && Number.isFinite(vid.duration) && vid.duration > 0) {
                    vid.currentTime = pct * vid.duration;
                  }
                }}
                className="h-1 w-full cursor-pointer accent-[#e2b65c]"
              />

              <div className="flex items-center justify-between text-white">
                <div className="text-xs">
                  <span className="font-bold text-[#e2b65c]">{activeReel.reelNumber}</span> ·{" "}
                  <span>{activeReel.title}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSoundMuted((m) => !m)}
                    aria-label={soundMuted ? "Unmute sound" : "Mute sound"}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-xs cursor-pointer"
                  >
                    {soundMuted ? "🔇" : "🔊"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStoryPaused((p) => !p)}
                    aria-label={storyPaused ? "Resume story" : "Pause story"}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-xs cursor-pointer"
                  >
                    {storyPaused ? "▶" : "❚❚"}
                  </button>
                  <button
                    type="button"
                    onClick={closeStoryModal}
                    data-testid="film-story-close"
                    aria-label="Close full-screen film"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-sm cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>

            {/* Tap Left / Right Side Navigation + Hold to Pause */}
            <div className="absolute inset-y-16 inset-x-0 z-10 grid grid-cols-3">
              <button
                type="button"
                aria-label="Previous story"
                onClick={() =>
                  setCenterIndex((i) => (i - 1 + FILM_REELS.length) % FILM_REELS.length)
                }
                className="h-full w-full cursor-pointer opacity-0"
              />
              <button
                type="button"
                aria-label="Hold or tap to pause story"
                onPointerDown={() => setStoryPaused(true)}
                onPointerUp={() => setStoryPaused(false)}
                onClick={() => setStoryPaused((p) => !p)}
                className="h-full w-full cursor-pointer opacity-0"
              />
              <button
                type="button"
                aria-label="Next story"
                onClick={() => setCenterIndex((i) => (i + 1) % FILM_REELS.length)}
                className="h-full w-full cursor-pointer opacity-0"
              />
            </div>

            {/* Captions + Featured Saree Add-to-Bag Footer */}
            <div className="absolute inset-x-0 bottom-0 z-20 p-5 text-white">
              <p className="rounded-xl bg-black/50 px-3 py-2 text-xs leading-relaxed text-white/92 backdrop-blur-xs">
                {activeReel.caption}
              </p>

              <div className="mt-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#e2b65c]">
                    Worn in this film
                  </p>
                  <p className="text-base font-extrabold">{activeReel.linkedProductName}</p>
                  <p className="text-xs font-semibold text-white/85">
                    {formatINR(activeReel.linkedPricePaise)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddReelSaree}
                  data-testid="film-story-add-btn"
                  className="pill-btn pill-btn--kumkum text-xs"
                >
                  <span>{addedPulse ? "Added" : "Add to bag"}</span>
                  <span className="pill-btn__circle">{addedPulse ? "✓" : "+"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
          document.body
        )}
    </section>
  );
}

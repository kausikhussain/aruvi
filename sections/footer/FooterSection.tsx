"use client";

import React, { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type * as THREE from "three";
import { BRAND } from "@/config/brand";
import { AruviGiantWordmark } from "@/components/AruviCrest";
import { versionedMediaUrl } from "@/lib/mediaVersion";
import { stageCoordinator } from "@/engine/stage";
import { createSilkShaderMaterial } from "@/engine/shaders/silkShader";
import { subscribeNewsletter, type NewsletterActionState } from "@/app/actions/newsletter";
import type { SilkMaterial } from "@/content/schemas";

const FOOTER_SILK_MATERIAL: SilkMaterial = {
  warpHex: "#781122",
  weftHex: "#440814",
  zariHex: "#e6ba5e",
  borderHex: "#2d050c",
  pattern: "butti-paisley",
  roughness: 0.35,
  metallic: 0.22,
  sheenStrength: 1.32,
};

const INITIAL_NEWSLETTER_STATE: NewsletterActionState = {
  status: "idle",
  message: "",
};

export function FooterSection() {
  const [revealProgress, setRevealProgress] = useState(0.2);
  const [webglActive, setWebglActive] = useState(false);
  const [state, formAction, isPending] = useActionState(
    subscribeNewsletter,
    INITIAL_NEWSLETTER_STATE
  );

  const sectionRef = useRef<HTMLElement>(null);

  // Stitch wordmark stitch-by-stitch on arrival
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    let raf = 0;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            setRevealProgress(1);
            obs.disconnect();
            return;
          }
          const t0 = performance.now();
          const animate = (now: number) => {
            const p = Math.min(1, (now - t0) / 580);
            setRevealProgress(0.2 + 0.8 * (1 - Math.pow(1 - p, 2.5)));
            if (p < 1) raf = requestAnimationFrame(animate);
          };
          raf = requestAnimationFrame(animate);
          obs.disconnect();
        }
      },
      { threshold: 0.02 }
    );
    obs.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
    };
  }, []);

  // Shared WebGL Footer Silk registered onto unified single StageCoordinator
  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl || !stageCoordinator.isWebGLAllowed()) return;

    let disposed = false;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let mesh: THREE.Mesh | null = null;
    let mat: THREE.ShaderMaterial | null = null;

    const cleanup = stageCoordinator.register({
      id: "footer",
      element: sectionEl,
      usesWebGL: true,
      onWebGLState: setWebglActive,
      mountScene: async ({ THREE: THREE_MOD, getSharedTextures }) => {
        if (disposed) return;
        const rect = sectionEl.getBoundingClientRect();

        scene = new THREE_MOD.Scene();
        camera = new THREE_MOD.PerspectiveCamera(
          38,
          Math.max(1, rect.width) / Math.max(1, rect.height),
          0.1,
          20
        );
        camera.position.set(0, 0, 3.2);

        mat = createSilkShaderMaterial(THREE_MOD, {
          primary: FOOTER_SILK_MATERIAL,
          isDarkRoom: true,
          borderHeight: 0.145,
          waveAmplitude: 0.85,
        });
        mesh = new THREE_MOD.Mesh(new THREE_MOD.PlaneGeometry(5.6, 2.9, 54, 28), mat);
        scene.add(mesh);

        getSharedTextures()
          .then(({ normalMap, borderTex }) => {
            if (disposed || !mat) return;
            if (normalMap && borderTex) {
              mat.uniforms.uNormalMap!.value = normalMap;
              mat.uniforms.uBorderTex!.value = borderTex;
              mat.uniforms.uHasTextures!.value = 1;
            }
          })
          .catch(() => {});
      },
      drawFrame: (frame, ctx) => {
        if (!ctx || !scene || !camera || !mat) return;
        const { renderer, rect } = ctx;
        const targetAspect = rect.width / Math.max(1, rect.height);
        if (Math.abs(camera.aspect - targetAspect) > 0.005) {
          camera.aspect = targetAspect;
          camera.updateProjectionMatrix();
        }
        mat.uniforms.uTime!.value = frame.reducedMotion ? 0 : frame.time;
        mat.uniforms.uPointer!.value.set(frame.pointerX, frame.pointerY);
        renderer.setClearColor(0x2c050c, 1);
        renderer.clear(true, true, true);
        renderer.render(scene, camera);
      },
      disposeScene: () => {
        mesh?.geometry.dispose();
        mat?.dispose();
        scene = null;
      },
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <footer
      ref={sectionRef}
      aria-label="Footer — The last silk"
      className="relative z-[2] flex w-full flex-col justify-between overflow-hidden px-5 pt-6 pb-8 md:px-[var(--gutter)] md:pt-8 md:pb-10 text-white"
      style={{
        minHeight: "var(--section-h)",
        background: webglActive
          ? "transparent"
          : "radial-gradient(circle at 30% 25%, #841427 0%, #510a16 58%, #2c050c 100%)",
      }}
    >
      {/* CSS Fallback Silk & Zari Temple Border */}
      {!webglActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 opacity-45"
          style={{
            backgroundImage:
              "repeating-linear-gradient(90deg, rgba(0,0,0,0.28) 0%, rgba(255,255,255,0.08) 12%, rgba(0,0,0,0.24) 24%)",
          }}
        />
      )}

      {/* Gold Temple Border along the lower cloth edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 md:h-24 opacity-90"
        style={{
          backgroundImage: `url('${versionedMediaUrl("/media/textures/zari-border.webp")}')`,
          backgroundRepeat: "repeat-x",
          backgroundSize: "auto 100%",
        }}
      />

      {/* Giant Woven Gold Wordmark — Fully Inside Viewport with No Clipped Swashes */}
      <div className="relative z-20 mx-auto w-full max-w-[1540px] px-2 md:px-6 pt-2">
        <AruviGiantWordmark
          className="w-full max-h-[34vh] drop-shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
          revealProgress={revealProgress}
        />
      </div>

      {/* Links, Newsletter & Demo Store Disclosure Printed on the Cloth */}
      <div className="relative z-20 mx-auto grid w-full max-w-[1580px] grid-cols-1 lg:grid-cols-12 gap-8 py-6">
        {/* Newsletter Left */}
        <div className="lg:col-span-4 space-y-4">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-white">
            {BRAND.sectionCopy.footer.title}
          </h2>
          <p className="text-xs text-white/75">{BRAND.sectionCopy.footer.newsletterPrompt}</p>

          <form
            action={formAction}
            className="relative flex items-center rounded-full border border-white/30 bg-black/20 p-1 max-w-sm backdrop-blur-xs"
          >
            {/* Honeypot input hidden from sighted/SR users */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />
            <label htmlFor="footer-email" className="sr-only">
              Email address
            </label>
            <input
              id="footer-email"
              name="email"
              type="email"
              required
              placeholder="Your email address"
              className="min-w-0 flex-1 bg-transparent px-4 py-2 text-sm text-white placeholder:text-white/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isPending}
              data-testid="footer-newsletter-btn"
              className="rounded-full bg-[#faf6ee] px-5 py-2 text-xs font-bold text-[#6e1222] transition hover:bg-white cursor-pointer disabled:opacity-60"
              style={{ minHeight: 38 }}
            >
              {isPending ? "Checking…" : "Subscribe"}
            </button>
          </form>

          {state.message && (
            <p
              role="status"
              data-testid="footer-newsletter-status"
              className="text-xs leading-relaxed text-[#f7df94]"
            >
              {state.message}
            </p>
          )}
        </div>

        {/* Navigation Columns: Collapsible Disclosures on Mobile, 4 Columns on Tablet/Desktop */}
        <div className="lg:col-span-8">
          <div className="flex flex-col divide-y divide-white/15 sm:hidden text-sm">
            <details className="py-2.5" open>
              <summary className="cursor-pointer font-semibold uppercase tracking-wider text-xs text-[#e2b65c]">
                Shop
              </summary>
              <ul className="mt-2.5 space-y-2 text-white/90">
                <li><a href="#catalogue" className="hover:text-[#e2b65c]">Silk sarees</a></li>
                <li><a href="#rail" className="hover:text-[#e2b65c]">Half sarees</a></li>
                <li><a href="#rail" className="hover:text-[#e2b65c]">Full-sleeve blouses</a></li>
                <li><a href="#rail" className="hover:text-[#e2b65c]">Half-sleeve blouses</a></li>
                <li><Link href="/catalogue" className="hover:text-[#e2b65c]">Direct Catalogue</Link></li>
              </ul>
            </details>
            <details className="py-2.5">
              <summary className="cursor-pointer font-semibold uppercase tracking-wider text-xs text-[#e2b65c]">
                Explore
              </summary>
              <ul className="mt-2.5 space-y-2 text-white/90">
                <li><Link href="/visit-the-store#story" className="hover:text-[#e2b65c]">Our story</Link></li>
                <li><Link href="/visit-the-store#craft" className="hover:text-[#e2b65c]">Craftsmanship</Link></li>
                <li><a href="#full-look" className="hover:text-[#e2b65c]">Wear the whole story</a></li>
                <li><a href="#bridal" className="hover:text-[#e2b65c]">Bridal corridor</a></li>
              </ul>
            </details>
            <details className="py-2.5">
              <summary className="cursor-pointer font-semibold uppercase tracking-wider text-xs text-[#e2b65c]">
                Support
              </summary>
              <ul className="mt-2.5 space-y-2 text-white/90">
                <li><Link href="/orders" className="hover:text-[#e2b65c]">Track order</Link></li>
                <li><Link href="/contact" className="hover:text-[#e2b65c]">Contact us</Link></li>
                <li><Link href="/shipping" className="hover:text-[#e2b65c]">Shipping &amp; delivery</Link></li>
                <li><Link href="/returns" className="hover:text-[#e2b65c]">Returns &amp; exchanges</Link></li>
                <li><Link href="/visit-the-store" className="hover:text-[#e2b65c]">Visit the Store</Link></li>
              </ul>
            </details>
            <details className="py-2.5">
              <summary className="cursor-pointer font-semibold uppercase tracking-wider text-xs text-[#e2b65c]">
                Legal
              </summary>
              <ul className="mt-2.5 space-y-2 text-white/90">
                <li><Link href="/terms" className="hover:text-[#e2b65c]">Terms &amp; conditions</Link></li>
                <li><Link href="/privacy" className="hover:text-[#e2b65c]">Privacy policy</Link></li>
                <li>
                  <a
                    href="#hero"
                    onClick={(e) => {
                      e.preventDefault();
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-[#e2b65c]"
                  >
                    Back to top ↑
                  </a>
                </li>
              </ul>
            </details>
          </div>

          <div className="hidden sm:grid grid-cols-4 gap-6 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#e2b65c] mb-3">
                Shop
              </p>
              <ul className="space-y-2 text-white/90">
                <li><a href="#catalogue" className="hover:text-[#e2b65c]">Silk sarees</a></li>
                <li><a href="#rail" className="hover:text-[#e2b65c]">Half sarees</a></li>
                <li><a href="#rail" className="hover:text-[#e2b65c]">Full-sleeve blouses</a></li>
                <li><a href="#rail" className="hover:text-[#e2b65c]">Half-sleeve blouses</a></li>
                <li><Link href="/catalogue" className="hover:text-[#e2b65c]">Direct directory</Link></li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#e2b65c] mb-3">
                Explore
              </p>
              <ul className="space-y-2 text-white/90">
                <li><Link href="/visit-the-store#story" className="hover:text-[#e2b65c]">Our story</Link></li>
                <li><Link href="/visit-the-store#craft" className="hover:text-[#e2b65c]">Craftsmanship</Link></li>
                <li><a href="#full-look" className="hover:text-[#e2b65c]">Wear the whole story</a></li>
                <li><a href="#bridal" className="hover:text-[#e2b65c]">Bridal corridor</a></li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#e2b65c] mb-3">
                Support
              </p>
              <ul className="space-y-2 text-white/90">
                <li><Link href="/orders" className="hover:text-[#e2b65c]">Track order</Link></li>
                <li><Link href="/contact" className="hover:text-[#e2b65c]">Contact us</Link></li>
                <li><Link href="/shipping" className="hover:text-[#e2b65c]">Shipping &amp; delivery</Link></li>
                <li><Link href="/returns" className="hover:text-[#e2b65c]">Returns &amp; exchanges</Link></li>
                <li><Link href="/visit-the-store" className="hover:text-[#e2b65c]">Visit the Store</Link></li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#e2b65c] mb-3">
                Legal
              </p>
              <ul className="space-y-2 text-white/90">
                <li><Link href="/terms" className="hover:text-[#e2b65c]">Terms &amp; conditions</Link></li>
                <li><Link href="/privacy" className="hover:text-[#e2b65c]">Privacy policy</Link></li>
                <li>
                  <a
                    href="#hero"
                    onClick={(e) => {
                      e.preventDefault();
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="inline-flex items-center gap-1 hover:text-[#e2b65c]"
                  >
                    Back to top ↑
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Demo Store Disclosure Pill */}
      <div className="relative z-20 mx-auto flex w-full max-w-[1580px] justify-end pb-4">
        <p
          data-testid="footer-demo-disclosure"
          className="rounded-full bg-[#24060c]/90 px-4 py-1.5 text-[11px] font-medium text-[#f5dfb1] border border-[#e2b65c]/45 shadow-lg"
        >
          {BRAND.copyrightLine}
        </p>
      </div>
    </footer>
  );
}

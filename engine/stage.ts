"use client";

import type * as THREE from "three";
import { QualityGovernor } from "./qualityGovernor";
import { createThreeTexture } from "./imageLoader";

export interface StageFrameInfo {
  readonly time: number;
  readonly dt: number;
  readonly pointerX: number; // normalized -1..1
  readonly pointerY: number; // normalized -1..1
  readonly pointerVx: number;
  readonly pointerVy: number;
  readonly scrollProgress: number;
  readonly dpr: number;
  readonly reducedMotion: boolean;
}

export interface SharedTextures {
  readonly normalMap: THREE.Texture | null;
  readonly borderTex: THREE.Texture | null;
}

export interface StageSceneHandle {
  readonly id: string;
  readonly element: HTMLElement;
  readonly getViewportEl?: () => HTMLElement | null;
  readonly onWebGLState?: (active: boolean) => void;
  readonly mountScene: (ctx: {
    THREE: typeof THREE;
    renderer: THREE.WebGLRenderer;
    getSharedTextures: () => Promise<SharedTextures>;
  }) => Promise<void> | void;
  readonly drawFrame: (
    frame: StageFrameInfo,
    ctx?: { renderer: THREE.WebGLRenderer; rect: DOMRect }
  ) => void;
  readonly disposeScene: () => void;
  readonly usesWebGL?: boolean;
}

export interface DomTickerHandle {
  readonly id: string;
  readonly element: HTMLElement;
  readonly alwaysRun?: boolean;
  readonly tick: (frame: StageFrameInfo, nowMs: number) => void;
}

interface RegisteredScene {
  handle: StageSceneHandle;
  visible: boolean;
  mounted: boolean;
  mounting: boolean;
  distanceFromCenter: number;
}

interface RegisteredDomTicker {
  handle: DomTickerHandle;
  visible: boolean;
}

class StageCoordinator {
  private scenes = new Map<string, RegisteredScene>();
  private domTickers = new Map<string, RegisteredDomTicker>();
  private rafId: number | null = null;
  private idleTimer: number | null = null;
  private lastTick = 0;
  private startTime = 0;
  private governor = new QualityGovernor();
  private observer: IntersectionObserver | null = null;

  private canvasEl: HTMLCanvasElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private threeMod: typeof THREE | null = null;
  private sizeVec: THREE.Vector2 | null = null;
  private scrollRafId: number | null = null;
  private rendererPromise: Promise<THREE.WebGLRenderer | null> | null = null;
  private sharedTextures: SharedTextures | null = null;
  private sharedTexturesPromise: Promise<SharedTextures> | null = null;
  private contextLost = false;

  private rawPointerX = 0;
  private rawPointerY = 0;
  private pointerX = 0;
  private pointerY = 0;
  private pointerVx = 0;
  private pointerVy = 0;
  private scrollProgress = 0;
  private lastScrollAt = 0;
  private tabVisible = true;
  private reducedMotion = false;
  private webglDisabled = false;
  private listenersBound = false;

  public attachCanvas(canvas: HTMLCanvasElement | null): void {
    this.canvasEl = canvas;
    if (!canvas) {
      this.disposeSharedRenderer();
      return;
    }
    this.ensureListeners();
    if (this.scenes.size > 0) {
      this.scheduleIdlePrepare();
    }
  }

  public isWebGLAllowed(): boolean {
    if (this.webglDisabled || this.contextLost) return false;
    if (typeof window === "undefined") return false;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("nowebgl") === "1") {
        this.webglDisabled = true;
        return false;
      }
      const probe = document.createElement("canvas");
      const gl = probe.getContext("webgl2") || probe.getContext("webgl");
      if (!gl) {
        this.webglDisabled = true;
        return false;
      }
      // Explicitly release temporary capability-probe GL context cleanly
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return true;
    } catch {
      return false;
    }
  }

  public isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  public getQualityGovernor(): QualityGovernor {
    return this.governor;
  }

  public getLiveContextCount(): number {
    return this.renderer && !this.contextLost ? 1 : 0;
  }

  public getSchedulerStats(): {
    liveWebGLContexts: number;
    mountedScenes: number;
    domTickerCount: number;
    dpr: number;
  } {
    let mountedScenes = 0;
    for (const [, reg] of this.scenes) {
      if (reg.mounted) mountedScenes += 1;
    }
    return {
      liveWebGLContexts: this.getLiveContextCount(),
      mountedScenes,
      domTickerCount: this.domTickers.size,
      dpr: this.governor.getCurrentDpr(),
    };
  }

  public registerDomTicker(handle: DomTickerHandle): () => void {
    this.ensureListeners();
    const rect = handle.element.getBoundingClientRect();
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 720;
    const initiallyVisible =
      Boolean(handle.alwaysRun) ||
      (rect.bottom >= -120 && rect.top <= vh + 120 && rect.right >= 0 && rect.left <= vw);

    this.domTickers.set(handle.id, { handle, visible: initiallyVisible });
    if (!handle.alwaysRun) {
      this.observer?.observe(handle.element);
    }
    this.ensureLoop();

    return () => {
      if (!handle.alwaysRun) {
        this.observer?.unobserve(handle.element);
      }
      this.domTickers.delete(handle.id);
      if (this.scenes.size === 0 && this.domTickers.size === 0) {
        this.stopLoop();
      }
    };
  }

  private async ensureRenderer(): Promise<THREE.WebGLRenderer | null> {
    if (!this.isWebGLAllowed()) return null;
    if (this.renderer) return this.renderer;
    if (this.rendererPromise) return this.rendererPromise;

    this.rendererPromise = (async () => {
      const canvas = this.canvasEl;
      if (!canvas) return null;

      const THREE_MOD = this.threeMod ?? (await import("three"));
      this.threeMod = THREE_MOD;

      const renderer = new THREE_MOD.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      const dpr = this.governor.getEffectiveDpr(w, h);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      renderer.setScissorTest(true);
      renderer.autoClear = false;
      renderer.toneMapping = THREE_MOD.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;

      canvas.addEventListener("webglcontextlost", (ev) => {
        ev.preventDefault();
        this.contextLost = true;
        for (const [, reg] of this.scenes) {
          reg.handle.onWebGLState?.(false);
        }
      });

      canvas.addEventListener("webglcontextrestored", () => {
        this.contextLost = false;
        for (const [, reg] of this.scenes) {
          if (reg.mounted) {
            reg.handle.onWebGLState?.(true);
          }
        }
      });

      this.renderer = renderer;
      return renderer;
    })();

    try {
      return await this.rendererPromise;
    } finally {
      this.rendererPromise = null;
    }
  }

  private getSharedTextures = async (): Promise<SharedTextures> => {
    if (this.sharedTextures) return this.sharedTextures;
    if (this.sharedTexturesPromise) return this.sharedTexturesPromise;

    this.sharedTexturesPromise = (async () => {
      const THREE_MOD = this.threeMod ?? (await import("three"));
      this.threeMod = THREE_MOD;
      const [normalMap, borderTex] = await Promise.all([
        createThreeTexture(THREE_MOD, "/media/textures/weave-normal.webp", {
          repeat: true,
          srgb: false,
        }).catch(() => null),
        createThreeTexture(THREE_MOD, "/media/textures/zari-border.webp", {
          repeat: true,
          srgb: true,
        }).catch(() => null),
      ]);
      this.sharedTextures = { normalMap, borderTex };
      return this.sharedTextures;
    })();

    return this.sharedTexturesPromise;
  };

  public register(handle: StageSceneHandle): () => void {
    this.ensureListeners();

    const entry: RegisteredScene = {
      handle,
      visible: false,
      mounted: false,
      mounting: false,
      distanceFromCenter: 99999,
    };
    this.scenes.set(handle.id, entry);
    this.observer?.observe(handle.element);
    this.updateDistances();
    if (handle.id === "hero" && this.canvasEl) {
      entry.visible = true;
      void this.prepareNearestScene();
    } else {
      this.scheduleIdlePrepare();
    }
    this.ensureLoop();

    return () => {
      this.observer?.unobserve(handle.element);
      const current = this.scenes.get(handle.id);
      if (current?.mounted) {
        current.handle.onWebGLState?.(false);
        current.handle.disposeScene();
      }
      this.scenes.delete(handle.id);
      if (this.scenes.size === 0 && this.domTickers.size === 0) {
        this.stopLoop();
      }
    };
  }

  private ensureListeners(): void {
    if (this.listenersBound || typeof window === "undefined") return;
    this.listenersBound = true;

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.reducedMotion = mq.matches;
    mq.addEventListener("change", (ev) => {
      this.reducedMotion = ev.matches;
    });

    this.tabVisible = document.visibilityState !== "hidden";
    document.addEventListener("visibilitychange", () => {
      this.tabVisible = document.visibilityState !== "hidden";
      if (this.tabVisible) {
        this.lastTick = performance.now();
        this.ensureLoop();
      }
    });

    window.addEventListener(
      "pointermove",
      (ev) => {
        const w = window.innerWidth || 1;
        const h = window.innerHeight || 1;
        this.rawPointerX = (ev.clientX / w) * 2 - 1;
        this.rawPointerY = -((ev.clientY / h) * 2 - 1);
      },
      { passive: true }
    );

    window.addEventListener(
      "scroll",
      () => {
        this.lastScrollAt = performance.now();
        if (this.scrollRafId === null) {
          this.scrollRafId = requestAnimationFrame(() => {
            this.scrollRafId = null;
            const maxScroll = Math.max(
              1,
              document.documentElement.scrollHeight - window.innerHeight
            );
            this.scrollProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
            this.updateDistances();
          });
        }
      },
      { passive: true }
    );

    this.observer = new IntersectionObserver(
      (entries) => {
        let shouldPrepare = false;
        for (const item of entries) {
          for (const [, reg] of this.scenes) {
            if (reg.handle.element === item.target) {
              reg.visible = item.isIntersecting;
              if (reg.visible && !reg.mounted && !reg.mounting) {
                shouldPrepare = true;
              }
            }
          }
          for (const [, dom] of this.domTickers) {
            if (dom.handle.element === item.target) {
              dom.visible = item.isIntersecting;
            }
          }
        }
        this.updateDistances();
        if (shouldPrepare) {
          this.scheduleIdlePrepare();
        }
      },
      { rootMargin: "260px 0px 260px 0px", threshold: 0.01 }
    );
  }

  private updateDistances(): void {
    if (typeof window === "undefined") return;
    const viewportMid = window.innerHeight * 0.5;
    for (const [, reg] of this.scenes) {
      const rect = reg.handle.element.getBoundingClientRect();
      const mid = rect.top + rect.height * 0.5;
      reg.distanceFromCenter = Math.abs(mid - viewportMid);
    }
  }

  private scheduleIdlePrepare(): void {
    if (typeof window === "undefined") return;
    if (this.idleTimer !== null) return;

    const run = () => {
      this.idleTimer = null;
      if (performance.now() - this.lastScrollAt < 90) {
        this.scheduleIdlePrepare();
        return;
      }
      void this.prepareNearestScene();
    };

    if (typeof window.requestIdleCallback === "function") {
      this.idleTimer = window.requestIdleCallback(run, { timeout: 220 }) as unknown as number;
    } else {
      this.idleTimer = Number(globalThis.setTimeout(run, 60));
    }
  }

  private async prepareNearestScene(): Promise<void> {
    if (!this.isWebGLAllowed()) return;
    const candidates = Array.from(this.scenes.values())
      .filter(
        (s) =>
          !s.mounted &&
          !s.mounting &&
          (s.visible || s.distanceFromCenter < window.innerHeight * 0.9)
      )
      .sort((a, b) => a.distanceFromCenter - b.distanceFromCenter);

    const next = candidates[0];
    if (!next) return;

    next.mounting = true;
    try {
      const renderer = await this.ensureRenderer();
      if (!renderer || !this.threeMod) return;
      await next.handle.mountScene({
        THREE: this.threeMod,
        renderer,
        getSharedTextures: this.getSharedTextures,
      });
      next.mounted = true;
      next.handle.onWebGLState?.(!this.contextLost);
    } finally {
      next.mounting = false;
    }

    if (candidates.length > 1) {
      this.scheduleIdlePrepare();
    }
  }

  private ensureLoop(): void {
    if (this.rafId !== null || typeof requestAnimationFrame !== "function") return;
    this.startTime = performance.now();
    this.lastTick = this.startTime;

    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      if (!this.tabVisible) return;

      const dtMs = Math.max(1, Math.min(50, now - this.lastTick));
      this.lastTick = now;
      const dt = dtMs / 1000;
      const dpr = this.governor.recordFrame(dtMs);

      const prevX = this.pointerX;
      const prevY = this.pointerY;
      const lerpAmt = Math.min(1, dt * 8.5);
      this.pointerX += (this.rawPointerX - this.pointerX) * lerpAmt;
      this.pointerY += (this.rawPointerY - this.pointerY) * lerpAmt;
      this.pointerVx = (this.pointerX - prevX) / dt;
      this.pointerVy = (this.pointerY - prevY) / dt;

      const frame: StageFrameInfo = {
        time: (now - this.startTime) / 1000,
        dt,
        pointerX: this.pointerX,
        pointerY: this.pointerY,
        pointerVx: this.pointerVx,
        pointerVy: this.pointerVy,
        scrollProgress: this.scrollProgress,
        dpr,
        reducedMotion: this.reducedMotion,
      };

      // Step visible DOM / Verlet / inertial animations on unified StageCoordinator clock
      for (const [, dom] of this.domTickers) {
        if (dom.visible || dom.handle.alwaysRun) {
          dom.handle.tick(frame, now);
        }
      }

      const renderer = this.renderer;
      if (!renderer || this.contextLost) return;

      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const targetDpr = this.governor.getEffectiveDpr(vw, vh);
      if (Math.abs(renderer.getPixelRatio() - targetDpr) > 0.08) {
        renderer.setPixelRatio(targetDpr);
        renderer.setSize(vw, vh, false);
      } else {
        if (!this.sizeVec) {
          this.sizeVec = new this.threeMod!.Vector2();
        }
        const sizeVec = renderer.getSize(this.sizeVec);
        if (Math.abs(sizeVec.x - vw) > 2 || Math.abs(sizeVec.y - vh) > 2) {
          renderer.setSize(vw, vh, false);
        }
      }

      const visibleToRender: { reg: RegisteredScene; targetEl: HTMLElement; rect: DOMRect }[] = [];
      for (const [, reg] of this.scenes) {
        // Release far-offscreen WebGL scenes beyond 4.5 viewport heights to preserve VRAM
        if (reg.mounted && !reg.visible && reg.distanceFromCenter > vh * 4.5) {
          reg.handle.onWebGLState?.(false);
          reg.handle.disposeScene();
          reg.mounted = false;
          continue;
        }
        if (!reg.visible || !reg.mounted) continue;
        const targetEl = reg.handle.getViewportEl?.() ?? reg.handle.element;
        const rect = targetEl.getBoundingClientRect();
        if (rect.width <= 1 || rect.height <= 1 || rect.bottom <= 0 || rect.top >= vh) {
          continue;
        }
        visibleToRender.push({ reg, targetEl, rect });
      }

      if (visibleToRender.length === 0) return;

      // Clear full shared viewport transparently before scissor-rendering visible scenes
      renderer.setScissorTest(false);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, true);
      renderer.setScissorTest(true);

      for (const { reg, rect } of visibleToRender) {
        const viewY = vh - rect.bottom;
        const scLeft = Math.max(0, Math.floor(rect.left));
        const scRight = Math.min(vw, Math.ceil(rect.right));
        const scBottom = Math.max(0, Math.floor(viewY));
        const scTop = Math.min(vh, Math.ceil(vh - rect.top));
        const scW = scRight - scLeft;
        const scH = scTop - scBottom;
        if (scW <= 0 || scH <= 0) continue;

        renderer.setViewport(rect.left, viewY, rect.width, rect.height);
        renderer.setScissor(scLeft, scBottom, scW, scH);
        reg.handle.drawFrame(frame, { renderer, rect });
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.scrollRafId !== null) {
      cancelAnimationFrame(this.scrollRafId);
      this.scrollRafId = null;
    }
  }

  private disposeSharedRenderer(): void {
    this.stopLoop();
    for (const [, reg] of this.scenes) {
      if (reg.mounted) {
        reg.handle.disposeScene();
        reg.mounted = false;
      }
    }
    this.sharedTextures?.normalMap?.dispose();
    this.sharedTextures?.borderTex?.dispose();
    this.sharedTextures = null;
    this.sharedTexturesPromise = null;
    this.renderer?.dispose();
    this.renderer = null;
  }
}

export const stageCoordinator = new StageCoordinator();

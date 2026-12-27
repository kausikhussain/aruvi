import type * as THREE from "three";
import { BRAND } from "@/config/brand";
import type { HeroSilk } from "@/content/schemas";
import { HERO_SILKS } from "@/content/hero";
import { stageCoordinator } from "@/engine/stage";
import { createSilkShaderMaterial } from "@/engine/shaders/silkShader";

export interface HeroSceneController {
  updateUniforms: (
    leftIdx: number,
    rightIdx: number,
    foldX: number,
    wipeActive: boolean
  ) => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

/**
 * Renders the split stitched gold headline ("Silk / for the" | "woven / divine.")
 * directly into an aspect-matched offscreen CanvasTexture uploaded onto the WebGL
 * hanging cloth mesh so the letters deform, cast relief shadow, and reflect key light
 * as physical threads on the saree.
 */
function paintStitchedHeadlineTexture(
  canvas: HTMLCanvasElement,
  widthPx: number,
  heightPx: number
) {
  const aspect = Math.max(0.42, Math.min(2.4, widthPx / Math.max(1, heightPx)));
  const cw = widthPx < 768 ? 1024 : 2048;
  const ch = Math.max(512, Math.round(cw / aspect));
  canvas.width = cw;
  canvas.height = ch;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, cw, ch);

  const isPhone = widthPx < 768;
  // Generous side inset inside the 1.02x viewport-filling plane so zero edge letters ever clip
  const padX = isPhone ? Math.round(cw * 0.072) : Math.round(cw * 0.052);
  const fontSize = isPhone ? Math.round(cw * 0.108) : Math.round(cw * 0.084);
  const lineGap = Math.round(fontSize * 0.96);
  const topY = isPhone ? Math.round(ch * 0.135) : Math.round(ch * 0.305);

  ctx.save();
  ctx.font = `800 ${fontSize}px "Inter Variable", "Inter", system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = "top";

  const goldGrad = ctx.createLinearGradient(0, topY, 0, topY + lineGap * 2.1);
  goldGrad.addColorStop(0, "#fff5cc");
  goldGrad.addColorStop(0.42, "#f0c96e");
  goldGrad.addColorStop(0.76, "#c98d2e");
  goldGrad.addColorStop(1, "#f7dc8e");

  ctx.shadowColor = "rgba(18, 4, 14, 0.56)";
  ctx.shadowBlur = Math.round(fontSize * 0.1);
  ctx.shadowOffsetX = Math.round(fontSize * 0.03);
  ctx.shadowOffsetY = Math.round(fontSize * 0.045);

  ctx.fillStyle = goldGrad;

  // Left block: "Silk" / "for the"
  ctx.textAlign = "left";
  ctx.fillText(BRAND.sectionCopy.hero.leftTop, padX, topY);
  ctx.fillText(BRAND.sectionCopy.hero.leftBottom, padX, topY + lineGap);

  // Right block: "woven" / "divine."
  ctx.textAlign = "right";
  const rightEdge = cw - padX;
  ctx.fillText(BRAND.sectionCopy.hero.rightTop, rightEdge, topY);
  ctx.fillText(BRAND.sectionCopy.hero.rightBottom, rightEdge, topY + lineGap);

  // Diagonal 45-degree embroidery stitch ribbing inside letterforms matching ref 01
  ctx.shadowColor = "transparent";
  ctx.globalCompositeOperation = "source-atop";
  ctx.lineWidth = isPhone ? 2 : 3;
  for (let d = -ch; d < cw + ch; d += isPhone ? 7 : 9) {
    ctx.strokeStyle = d % 14 === 0 ? "rgba(255, 248, 220, 0.18)" : "rgba(88, 48, 6, 0.18)";
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d - ch * 0.35, ch);
    ctx.stroke();
  }
  ctx.restore();
}

export function mountHeroSharedScene(params: {
  sectionEl: HTMLElement;
  initialIndex: number;
  initialPaused?: boolean;
  onWebGLState: (active: boolean) => void;
  onPointerDrift: (x: number, y: number) => void;
}): HeroSceneController {
  let disposed = false;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let mesh: THREE.Mesh | null = null;
  let mat: THREE.ShaderMaterial | null = null;
  let overlayCanvas: HTMLCanvasElement | null = null;
  let overlayTex: THREE.CanvasTexture | null = null;
  let lastPaintW = 0;
  let lastPaintH = 0;
  let externalPaused = Boolean(params.initialPaused);

  let pendingState = {
    leftIdx: params.initialIndex,
    rightIdx: params.initialIndex,
    foldX: 0,
    wipeActive: false,
  };

  const patternVal = (p: HeroSilk["material"]["pattern"]) =>
    p === "temple-checks" ? 1.0 : p === "brocade-floral" ? 2.0 : 0.0;

  const applyUniforms = () => {
    if (!mat) return;
    const leftSilk = HERO_SILKS[pendingState.leftIdx] ?? HERO_SILKS[1]!;
    const rightSilk = HERO_SILKS[pendingState.rightIdx] ?? HERO_SILKS[1]!;

    mat.uniforms.uWarpA!.value.set(leftSilk.material.warpHex);
    mat.uniforms.uWeftA!.value.set(leftSilk.material.weftHex);
    mat.uniforms.uZariA!.value.set(leftSilk.material.zariHex);
    mat.uniforms.uBorderA!.value.set(leftSilk.material.borderHex);
    mat.uniforms.uPatternA!.value = patternVal(leftSilk.material.pattern);

    mat.uniforms.uWarpB!.value.set(rightSilk.material.warpHex);
    mat.uniforms.uWeftB!.value.set(rightSilk.material.weftHex);
    mat.uniforms.uZariB!.value.set(rightSilk.material.zariHex);
    mat.uniforms.uBorderB!.value.set(rightSilk.material.borderHex);
    mat.uniforms.uPatternB!.value = patternVal(rightSilk.material.pattern);

    mat.uniforms.uFoldProgress!.value = pendingState.foldX;
    mat.uniforms.uWipeActive!.value = pendingState.wipeActive ? 1.0 : 0.0;
  };

  const unregister = stageCoordinator.register({
    id: "hero",
    element: params.sectionEl,
    usesWebGL: true,
    onWebGLState: params.onWebGLState,
    mountScene: async ({ THREE: THREE_MOD, getSharedTextures }) => {
      if (disposed) return;
      const rect = params.sectionEl.getBoundingClientRect();
      scene = new THREE_MOD.Scene();
      camera = new THREE_MOD.PerspectiveCamera(
        38,
        Math.max(1, rect.width) / Math.max(1, rect.height),
        0.1,
        20
      );
      camera.position.set(0, 0, 3.2);

      overlayCanvas = document.createElement("canvas");
      paintStitchedHeadlineTexture(overlayCanvas, rect.width || 1920, rect.height || 1080);
      lastPaintW = rect.width;
      lastPaintH = rect.height;

      overlayTex = new THREE_MOD.CanvasTexture(overlayCanvas);
      overlayTex.colorSpace = THREE_MOD.SRGBColorSpace;
      overlayTex.minFilter = THREE_MOD.LinearFilter;
      overlayTex.magFilter = THREE_MOD.LinearFilter;
      overlayTex.needsUpdate = true;

      const initial = HERO_SILKS[pendingState.leftIdx] ?? HERO_SILKS[1]!;
      mat = createSilkShaderMaterial(THREE_MOD, {
        primary: initial.material,
        secondary: initial.material,
        borderHeight: 0.145,
        waveAmplitude: 1.0,
        overlayTex,
      });
      applyUniforms();

      // Subdivided grid spanning viewport smoothly on wide desktop and tall mobile
      const geo = new THREE_MOD.PlaneGeometry(6.8, 3.4, 88, 38);
      mesh = new THREE_MOD.Mesh(geo, mat);
      scene.add(mesh);

      getSharedTextures()
        .then(({ normalMap, borderTex }) => {
          if (disposed || !mat) return;
          if (normalMap && borderTex) {
            mat.uniforms.uNormalMap!.value = normalMap;
            mat.uniforms.uBorderTex!.value = borderTex;
            mat.uniforms.uHasTextures!.value = 1.0;
          }
        })
        .catch(() => {});
    },
    drawFrame: (frame, ctx) => {
      if (!ctx || !scene || !camera || !mat || !mesh) return;
      const { renderer, rect } = ctx;
      const targetAspect = rect.width / Math.max(1, rect.height);
      if (Math.abs(camera.aspect - targetAspect) > 0.005) {
        camera.aspect = targetAspect;
        camera.updateProjectionMatrix();
      }

      const frustumH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      const frustumW = frustumH * camera.aspect;
      mesh.scale.set((frustumW * 1.03) / 6.8, (frustumH * 1.03) / 3.4, 1);

      mat.uniforms.uAspect!.value = targetAspect;
      // Clean lower temple border below product text (~11% on desktop, ~12.5% on mobile)
      mat.uniforms.uBorderHeight!.value = Math.max(0.095, Math.min(0.13, 122 / Math.max(480, rect.height)));

      if (
        overlayCanvas &&
        overlayTex &&
        (Math.abs(rect.width - lastPaintW) > 36 || Math.abs(rect.height - lastPaintH) > 36)
      ) {
        lastPaintW = rect.width;
        lastPaintH = rect.height;
        paintStitchedHeadlineTexture(overlayCanvas, rect.width, rect.height);
        overlayTex.needsUpdate = true;
      }

      const freeze = frame.reducedMotion || externalPaused;
      mat.uniforms.uTime!.value = freeze ? 0.45 : frame.time;
      mat.uniforms.uPointer!.value.set(frame.pointerX, frame.pointerY);
      mat.uniforms.uWaveAmplitude!.value = frame.reducedMotion ? 0.18 : 1.0;

      if (!freeze) {
        params.onPointerDrift(
          Math.round(frame.pointerX * 4 * 10) / 10,
          Math.round(frame.pointerY * -3 * 10) / 10
        );
      }

      renderer.render(scene, camera);
    },
    disposeScene: () => {
      overlayTex?.dispose();
      mesh?.geometry.dispose();
      mat?.dispose();
      overlayTex = null;
      overlayCanvas = null;
      mesh = null;
      mat = null;
      scene = null;
    },
  });

  return {
    updateUniforms: (leftIdx, rightIdx, foldX, wipeActive) => {
      pendingState = { leftIdx, rightIdx, foldX, wipeActive };
      applyUniforms();
    },
    setPaused: (paused) => {
      externalPaused = paused;
    },
    dispose: () => {
      disposed = true;
      unregister();
    },
  };
}

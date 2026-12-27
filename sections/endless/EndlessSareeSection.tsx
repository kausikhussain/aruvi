"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type * as THREE from "three";
import { BRAND } from "@/config/brand";
import { ENDLESS_PANELS } from "@/content/endless";
import { ENDLESS_RIBBON_CLOTH_ASSET } from "@/content/endlessSareeAssets";
import { isApprovedMediaPath } from "@/content/shotRequests";
import { MediaSlot } from "@/components/MediaSlot";
import { versionedAvifUrl, versionedMediaUrl } from "@/lib/mediaVersion";
import { formatINR } from "@/lib/pricing";
import { stageCoordinator } from "@/engine/stage";
import { createThreeTexture } from "@/engine/imageLoader";
import { useAtelierHydrated, useAtelierStore } from "@/store/atelierStore";

const ENDLESS_VERTEX = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const ENDLESS_FRAGMENT = /* glsl */ `
  uniform sampler2D uPanelTex;
  uniform sampler2D uZariTex;
  uniform sampler2D uBorderTex;
  uniform sampler2D uNormalTex;
  uniform float uHasTex;
  uniform float uHasZariTex;
  uniform float uFocusWeight;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  vec3 sampleEndlessZariCloth(vec2 uv) {
    // Join ZARI.webp seamlessly across panel boundaries using its centered paisley/rosette pillar at x=0.50:
    // Left wing (vUv.x: 0..0.15 -> x: 0.50..0.585) continues right wing of prior panel (vUv.x: 0.85..1.0 -> x: 0.415..0.50)
    if (uv.x < 0.15) {
      float zx = 0.50 + (uv.x / 0.15) * 0.085;
      return texture2D(uZariTex, vec2(zx, clamp(uv.y, 0.0, 1.0))).rgb;
    }
    if (uv.x > 0.85) {
      float zx = 0.415 + ((uv.x - 0.85) / 0.15) * 0.085;
      return texture2D(uZariTex, vec2(zx, clamp(uv.y, 0.0, 1.0))).rgb;
    }
    float tMid = (uv.x - 0.15) / 0.70;
    vec3 leftBand = texture2D(uZariTex, vec2(0.585 + tMid * 0.28, clamp(uv.y, 0.0, 1.0))).rgb;
    vec3 rightBand = texture2D(uZariTex, vec2(0.135 + tMid * 0.28, clamp(uv.y, 0.0, 1.0))).rgb;
    return mix(leftBand, rightBand, smoothstep(0.25, 0.75, tMid));
  }

  void main() {
    vec3 warp = vec3(0.62, 0.06, 0.13);
    vec3 weft = vec3(0.30, 0.03, 0.07);
    vec3 zari = vec3(0.92, 0.76, 0.38);

    vec3 N = normalize(vNormal);
    if (uHasTex > 0.5 || uHasZariTex > 0.5) {
      vec3 mapN = texture2D(uNormalTex, vUv * vec2(12.0, 8.0)).xyz * 2.0 - 1.0;
      N = normalize(N + vec3(mapN.xy * 0.16, 0.0));
    }
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(vec3(0.22, 0.42, 1.0));
    vec3 H = normalize(L + V);

    float flank = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.35);
    vec3 silkBase = mix(warp, weft, flank * 0.85);

    // Continuous world-space + panel-focus blend so center panel is crisp natural color and wings gild into gold-on-silk
    float worldFocus = clamp(1.0 - abs(vWorldPos.x) * 0.40, 0.0, 1.0);
    float smoothFocus = clamp(max(worldFocus * 0.36, pow(clamp(uFocusWeight, 0.0, 1.0), 1.55)), 0.0, 1.0);

    vec3 clothColor = silkBase;
    if (uHasZariTex > 0.5) {
      vec3 wovenCloth = sampleEndlessZariCloth(vUv);
      clothColor = mix(wovenCloth, wovenCloth * vec3(0.76, 0.62, 0.68), flank * 0.35);
    } else {
      float inBottom = smoothstep(0.14, 0.105, vUv.y);
      float inTop = smoothstep(0.86, 0.895, vUv.y);
      float inBorder = max(inBottom, inTop);
      float toothWave = abs(fract(vUv.x * 48.0) - 0.5) * 2.0;
      float templeTeeth =
        (step(vUv.y, 0.14 + toothWave * 0.018) * step(0.12, vUv.y)) +
        (step(0.86 - toothWave * 0.018, vUv.y) * step(vUv.y, 0.88));

      float sidePillar = max(smoothstep(0.13, 0.08, vUv.x), smoothstep(0.87, 0.92, vUv.x));
      vec2 pGrid = vec2(fract(vUv.x * 12.0) - 0.5, fract(vUv.y * 3.0) - 0.5);
      float rDist = length(pGrid * vec2(1.0, 1.25));
      float petals = cos(atan(pGrid.y, pGrid.x) * 6.0) * 0.06;
      float motif = smoothstep(0.24 + petals, 0.17 + petals, rDist) * (0.65 + 0.35 * cos(rDist * 26.0));

      if (inBorder > 0.04) {
        vec3 wovenBand = mix(zari * 0.78, zari * 1.05, 0.5 + 0.5 * sin(vUv.x * 90.0) * sin(vUv.y * 40.0));
        clothColor = mix(clothColor, wovenBand, inBorder * 0.88);
      }
      clothColor = mix(clothColor, zari * 0.95, clamp(templeTeeth, 0.0, 1.0) * 0.86);
      clothColor = mix(clothColor, zari, sidePillar * motif * 0.9);
    }

    vec3 color = clothColor;

    // 2:3 Portrait frame inset inside crimson + lotus-vine zari ribbon margins
    float inFrameX = smoothstep(0.142, 0.154, vUv.x) * (1.0 - smoothstep(0.846, 0.858, vUv.x));
    float inFrameY = smoothstep(0.137, 0.149, vUv.y) * (1.0 - smoothstep(0.851, 0.863, vUv.y));
    float frameMask = inFrameX * inFrameY;

    float edgeL = smoothstep(0.138, 0.144, vUv.x) - smoothstep(0.151, 0.157, vUv.x);
    float edgeR = smoothstep(0.843, 0.849, vUv.x) - smoothstep(0.856, 0.862, vUv.x);
    float edgeB = smoothstep(0.133, 0.139, vUv.y) - smoothstep(0.146, 0.152, vUv.y);
    float edgeT = smoothstep(0.848, 0.854, vUv.y) - smoothstep(0.861, 0.867, vUv.y);
    float frameStroke = clamp((edgeL + edgeR) * inFrameY + (edgeB + edgeT) * inFrameX, 0.0, 1.0);

    if (frameMask > 0.01) {
      vec2 pUv = vec2((vUv.x - 0.15) / 0.70, (vUv.y - 0.145) / 0.71);
      if (uHasTex > 0.5) {
        vec4 portrait = texture2D(uPanelTex, clamp(pUv, 0.0, 1.0));
        float luma = dot(portrait.rgb, vec3(0.299, 0.587, 0.114));
        float toneMask = smoothstep(0.05, 0.86, luma);
        vec3 warmPhoto = portrait.rgb * vec3(1.18, 0.96, 0.80);
        vec3 warmGold = mix(clothColor * 0.42 + warmPhoto * 0.58, zari * (0.36 + pow(luma, 0.74) * 0.92), toneMask);
        vec3 panelColor = mix(warmGold, portrait.rgb, smoothstep(0.14, 0.84, smoothFocus));
        color = mix(color, panelColor, frameMask);
      } else {
        color = mix(color, mix(weft * 1.1, silkBase, 0.45), frameMask * 0.94);
      }
    }

    color = mix(color, zari * 1.02, frameStroke * 0.92);

    float wingFade = clamp(1.0 - smoothstep(3.4, 5.4, abs(vWorldPos.x)), 0.18, 1.0);
    float ndotl = clamp(dot(N, L) * 0.45 + 0.62, 0.0, 1.0);
    float spec = pow(max(0.0, dot(N, H)), 24.0) * 0.30;
    float centerLift = mix(0.86, 1.24, smoothFocus);
    vec3 lit = (color * ndotl * centerLift + zari * spec * (0.28 + 0.24 * (1.0 - frameMask))) * wingFade;
    gl_FragColor = vec4(lit, 1.0);
  }
`;

export function EndlessSareeSection() {
  const hydrated = useAtelierHydrated();
  const addToBag = useAtelierStore((s) => s.addToBag);
  const toggleWishlist = useAtelierStore((s) => s.toggleWishlist);
  const wishlist = useAtelierStore((s) => s.wishlist);

  const [activeIndex, setActiveIndex] = useState(0);
  const [webglActive, setWebglActive] = useState(false);
  const [addedPulse, setAddedPulse] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNearViewport(true);
          io.disconnect();
        }
      },
      { rootMargin: "700px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const webglActiveRef = useRef(false);
  const scrollPosRef = useRef(0); // continuous index offset [0..10)
  const targetOffsetRef = useRef<number | null>(null);
  const velocityRef = useRef(0);
  const isInspectingRef = useRef(false);
  const dragRef = useRef<{ active: boolean; lastX: number; startX: number; startY: number; axis: "none" | "x" | "y" }>({
    active: false,
    lastX: 0,
    startX: 0,
    startY: 0,
    axis: "none",
  });

  const currentPanel = ENDLESS_PANELS[activeIndex] ?? ENDLESS_PANELS[0]!;
  const isWishlisted =
    hydrated && wishlist.some((w) => w.productId === currentPanel.productId);

  const stepPanel = useCallback((delta: number) => {
    const cur = Math.round(scrollPosRef.current);
    const next = cur + delta;
    if (!webglActiveRef.current) {
      scrollPosRef.current = next;
      targetOffsetRef.current = null;
      const n = ENDLESS_PANELS.length;
      setActiveIndex(((next % n) + n) % n);
    } else {
      targetOffsetRef.current = next;
    }
  }, []);

  // Register continuous Catmull-Rom ribbon scene with unified StageCoordinator
  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl || !stageCoordinator.isWebGLAllowed()) return;

    let disposed = false;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let bgRibbonMesh: THREE.Mesh | null = null;
    let zariRibbonTex: THREE.Texture | null = null;
    const segmentMeshes: THREE.Mesh[] = [];
    const panelTextures: (THREE.Texture | null)[] = Array(ENDLESS_PANELS.length).fill(null);

    interface CurveSample {
      x: number;
      y: number;
      z: number;
      tx: number;
      ty: number;
      tz: number;
      nx: number;
      ny: number;
      nz: number;
      widthScale: number;
    }
    let curveTable: CurveSample[] = [];
    const SAMPLES = 240;

    const cleanup = stageCoordinator.register({
      id: "endless",
      element: sectionEl,
      usesWebGL: true,
      onWebGLState: (active) => {
        webglActiveRef.current = active;
        setWebglActive(active);
      },
      mountScene: async ({ THREE: THREE_MOD, getSharedTextures }) => {
        if (disposed) return;

        const rect = sectionEl.getBoundingClientRect();
        scene = new THREE_MOD.Scene();
        camera = new THREE_MOD.PerspectiveCamera(
          39,
          Math.max(1, rect.width) / Math.max(1, rect.height),
          0.1,
          30
        );
        camera.position.set(0, 0.02, 6.45);

        // Sweeping undulating S-curve matching 06-the-muse: clears top-left title and lower-right SKU cleanly
        const curve = new THREE_MOD.CatmullRomCurve3([
          new THREE_MOD.Vector3(-4.9, -1.65, -0.5),
          new THREE_MOD.Vector3(-2.35, -0.55, 0.72),
          new THREE_MOD.Vector3(-0.15, -0.02, 1.25),
          new THREE_MOD.Vector3(1.85, 0.25, 0.65),
          new THREE_MOD.Vector3(3.55, 0.95, -0.7),
          new THREE_MOD.Vector3(5.0, 1.55, -2.5),
        ]);

        curveTable = [];
        const upVec = new THREE_MOD.Vector3(0, 1, 0);
        for (let i = 0; i <= SAMPLES; i++) {
          const u = i / SAMPLES;
          const pt = curve.getPointAt(u);
          const tan = curve.getTangentAt(u).normalize();
          const norm = new THREE_MOD.Vector3().crossVectors(tan, upVec).normalize();
          if (norm.z < 0) norm.negate();
          const proxDist = Math.min(1, Math.abs(u - 0.5) * 1.9);
          const centerProximity = 0.5 * (1 + Math.cos(Math.PI * proxDist));
          curveTable.push({
            x: pt.x,
            y: pt.y,
            z: pt.z,
            tx: tan.x,
            ty: tan.y,
            tz: tan.z,
            nx: norm.x,
            ny: norm.y,
            nz: norm.z,
            widthScale: 0.78 + centerProximity * 0.42,
          });
        }

        // Background shadow pass: faint deeper saree curve looping behind center theatre
        const bgCurve = new THREE_MOD.CatmullRomCurve3([
          new THREE_MOD.Vector3(-4.2, 1.35, -4.4),
          new THREE_MOD.Vector3(-1.8, 0.55, -3.7),
          new THREE_MOD.Vector3(0.4, -0.35, -3.5),
          new THREE_MOD.Vector3(2.8, -1.25, -4.2),
        ]);
        const bgTube = new THREE_MOD.TubeGeometry(bgCurve, 44, 0.42, 6, false);
        const bgMat = new THREE_MOD.MeshBasicMaterial({
          color: 0x3b0912,
          transparent: true,
          opacity: 0.38,
        });
        bgRibbonMesh = new THREE_MOD.Mesh(bgTube, bgMat);
        bgRibbonMesh.scale.set(1, 0.36, 1);
        scene.add(bgRibbonMesh);

        const segCols = 22;
        const segRows = 12;
        for (let p = 0; p < ENDLESS_PANELS.length; p++) {
          const geo = new THREE_MOD.BufferGeometry();
          const vertCount = (segCols + 1) * (segRows + 1);
          const positions = new Float32Array(vertCount * 3);
          const normals = new Float32Array(vertCount * 3);
          const uvs = new Float32Array(vertCount * 2);
          const indices: number[] = [];

          for (let r = 0; r <= segRows; r++) {
            for (let c = 0; c <= segCols; c++) {
              const idx = r * (segCols + 1) + c;
              uvs[idx * 2] = c / segCols;
              uvs[idx * 2 + 1] = r / segRows;
            }
          }
          for (let r = 0; r < segRows; r++) {
            for (let c = 0; c < segCols; c++) {
              const a = r * (segCols + 1) + c;
              const b = a + 1;
              const d = (r + 1) * (segCols + 1) + c;
              const e = d + 1;
              indices.push(a, b, d, b, e, d);
            }
          }

          geo.setAttribute("position", new THREE_MOD.BufferAttribute(positions, 3));
          geo.setAttribute("normal", new THREE_MOD.BufferAttribute(normals, 3));
          geo.setAttribute("uv", new THREE_MOD.BufferAttribute(uvs, 2));
          geo.setIndex(indices);

          const mat = new THREE_MOD.ShaderMaterial({
            vertexShader: ENDLESS_VERTEX,
            fragmentShader: ENDLESS_FRAGMENT,
            side: THREE_MOD.DoubleSide,
            uniforms: {
              uPanelTex: { value: null },
              uZariTex: { value: null },
              uBorderTex: { value: null },
              uNormalTex: { value: null },
              uHasTex: { value: 0 },
              uHasZariTex: { value: 0 },
              uFocusWeight: { value: 0.5 },
              uTime: { value: 0 },
            },
          });

          const m = new THREE_MOD.Mesh(geo, mat);
          scene.add(m);
          segmentMeshes.push(m);
        }

        const bindZariRibbon = isApprovedMediaPath(ENDLESS_RIBBON_CLOTH_ASSET.path)
          ? createThreeTexture(THREE_MOD, ENDLESS_RIBBON_CLOTH_ASSET.path, { bypassQueue: true })
              .then((tex) => {
                if (disposed) {
                  tex.dispose();
                  return;
                }
                zariRibbonTex = tex;
                for (const m of segmentMeshes) {
                  const mat = m.material as THREE.ShaderMaterial;
                  mat.uniforms.uZariTex!.value = tex;
                  mat.uniforms.uHasZariTex!.value = 1;
                }
              })
              .catch(() => {})
          : Promise.resolve();

        const bindSharedMaps = getSharedTextures()
          .then(({ normalMap, borderTex }) => {
            if (disposed) return;
            for (const m of segmentMeshes) {
              const mat = m.material as THREE.ShaderMaterial;
              mat.uniforms.uBorderTex!.value = borderTex;
              mat.uniforms.uNormalTex!.value = normalMap;
            }
          })
          .catch(() => {});

        const loadPanelTexture = (i: number) => {
          const imgPath = ENDLESS_PANELS[i]!.portraitImage;
          if (!isApprovedMediaPath(imgPath)) return Promise.resolve();
          return createThreeTexture(THREE_MOD, imgPath, { bypassQueue: true })
            .then((tex) => {
              if (disposed) {
                tex.dispose();
                return;
              }
              panelTextures[i] = tex;
              const mesh = segmentMeshes[i];
              if (mesh) {
                const mat = mesh.material as THREE.ShaderMaterial;
                mat.uniforms.uPanelTex!.value = tex;
                mat.uniforms.uHasTex!.value = 1;
              }
            })
            .catch(() => {});
        };

        // Decode visible initial panels + Zari ribbon BEFORE first WebGL draw frame so genuine photos appear immediately
        const initialPriorityIndices = [0, 1, 2, 8, 9];
        await Promise.all([
          bindZariRibbon,
          bindSharedMaps,
          ...initialPriorityIndices.map((idx) => loadPanelTexture(idx)),
        ]);

        // Decode remaining 5 campaign portraits concurrently immediately thereafter
        for (let i = 0; i < ENDLESS_PANELS.length; i++) {
          if (!initialPriorityIndices.includes(i)) {
            void loadPanelTexture(i);
          }
        }
      },
      drawFrame: (frame, ctx) => {
        if (!ctx || !scene || !camera || curveTable.length === 0) return;
        const { renderer, rect } = ctx;
        const targetAspect = rect.width / Math.max(1, rect.height);
        const targetFov = targetAspect < 1 ? 45 : 39;
        const targetCamZ = targetAspect < 1 ? 6.45 + (1 - targetAspect) * 5.2 : 6.45;
        camera.position.z = targetCamZ;
        camera.position.y = targetAspect < 1 ? -0.04 : 0.02;
        if (Math.abs(camera.aspect - targetAspect) > 0.005 || Math.abs(camera.fov - targetFov) > 0.05) {
          camera.aspect = targetAspect;
          camera.fov = targetFov;
          camera.updateProjectionMatrix();
        }

        if (targetOffsetRef.current !== null) {
          const diff = targetOffsetRef.current - scrollPosRef.current;
          scrollPosRef.current += diff * Math.min(1, frame.dt * 6);
          if (Math.abs(diff) < 0.005) {
            scrollPosRef.current = targetOffsetRef.current;
            targetOffsetRef.current = null;
          }
        } else if (!dragRef.current.active) {
          scrollPosRef.current += velocityRef.current * frame.dt;
          velocityRef.current *= Math.pow(0.08, frame.dt);
          const paused = useAtelierStore.getState().globalPaused;
          if (!frame.reducedMotion && !paused && !isInspectingRef.current && Math.abs(velocityRef.current) < 0.02) {
            scrollPosRef.current += frame.dt * 0.14;
          }
        }

        const N = ENDLESS_PANELS.length;
        const spanPerPanel = 0.148;
        let bestIdx = 0;
        let bestDist = 999;

        const segCols = 22;
        const segRows = 12;

        for (let p = 0; p < N; p++) {
          const mesh = segmentMeshes[p];
          if (!mesh) continue;

          let rel = (p - (scrollPosRef.current % N) + N) % N;
          if (rel > N / 2) rel -= N;

          const uCenter = 0.5 + rel * spanPerPanel;
          const uStart = uCenter - spanPerPanel * 0.5;
          const uEnd = uCenter + spanPerPanel * 0.5;

          const visible = uEnd > -0.05 && uStart < 1.05;
          mesh.visible = visible;

          const distFromCenter = Math.abs(rel);
          if (distFromCenter < bestDist) {
            bestDist = distFromCenter;
            bestIdx = p;
          }

          if (!visible) continue;

          const posAttr = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
          const normAttr = mesh.geometry.getAttribute("normal") as THREE.BufferAttribute;
          const posArr = posAttr.array as Float32Array;
          const normArr = normAttr.array as Float32Array;

          for (let r = 0; r <= segRows; r++) {
            const v = r / segRows - 0.5;
            for (let c = 0; c <= segCols; c++) {
              const uLocal = c / segCols;
              const uCurve = Math.max(0, Math.min(1, uStart + uLocal * spanPerPanel));
              const sampleF = uCurve * SAMPLES;
              const s0 = Math.min(SAMPLES, Math.floor(sampleF));
              const s1 = Math.min(SAMPLES, s0 + 1);
              const f = sampleF - s0;
              const a = curveTable[s0]!;
              const b = curveTable[s1]!;

              const px = a.x + (b.x - a.x) * f;
              const py = a.y + (b.y - a.y) * f;
              const pz = a.z + (b.z - a.z) * f;
              const nx = a.nx + (b.nx - a.nx) * f;
              const ny = a.ny + (b.ny - a.ny) * f;
              const nz = a.nz + (b.nz - a.nz) * f;
              const wScale = a.widthScale + (b.widthScale - a.widthScale) * f;

              const ribbonH = 2.13 * wScale;
              const flutter = frame.reducedMotion
                ? 0
                : Math.sin(uCurve * 16.0 - frame.time * 1.2 + v * 3.0) * 0.04;
              const verticalFold = Math.sin(uCurve * 9.0) * 0.08 * (1 - Math.abs(v));
              const tiltY = v * ribbonH;
              const idx = r * (segCols + 1) + c;

              posArr[idx * 3] = px;
              posArr[idx * 3 + 1] = py + tiltY + Math.cos(uCurve * 7.0) * 0.09;
              posArr[idx * 3 + 2] = pz + flutter + verticalFold + Math.sin(v * Math.PI) * 0.14;

              normArr[idx * 3] = nx;
              normArr[idx * 3 + 1] = ny;
              normArr[idx * 3 + 2] = nz;
            }
          }

          posAttr.needsUpdate = true;
          normAttr.needsUpdate = true;

          const mat = mesh.material as THREE.ShaderMaterial;
          mat.uniforms.uFocusWeight!.value = Math.max(0, 1 - distFromCenter * 0.85);
          mat.uniforms.uTime!.value = frame.time;
        }

        setActiveIndex((prev) => (prev !== bestIdx ? bestIdx : prev));
        renderer.setClearColor(0x170c0a, 1);
        renderer.clear(true, true, true);
        renderer.render(scene, camera);
      },
      disposeScene: () => {
        if (bgRibbonMesh) {
          bgRibbonMesh.geometry.dispose();
          (bgRibbonMesh.material as THREE.Material).dispose();
          bgRibbonMesh = null;
        }
        for (const m of segmentMeshes) {
          m.geometry.dispose();
          (m.material as THREE.ShaderMaterial).dispose();
        }
        segmentMeshes.length = 0;
        panelTextures.forEach((t) => t?.dispose());
        zariRibbonTex?.dispose();
        zariRibbonTex = null;
        scene = null;
      },
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  // Pointer drag/swipe handler without breaking vertical scroll
  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest("button, a")) return;
    dragRef.current = {
      active: true,
      lastX: e.clientX,
      startX: e.clientX,
      startY: e.clientY,
      axis: "none",
    };
    targetOffsetRef.current = null;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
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

    const deltaPanels = -dx / 240;
    scrollPosRef.current += deltaPanels;
    velocityRef.current = deltaPanels * 36;
    if (!webglActiveRef.current) {
      const n = ENDLESS_PANELS.length;
      setActiveIndex(((Math.round(scrollPosRef.current) % n) + n) % n);
    }
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
  };

  const handleAdd = () => {
    addToBag({
      uid: currentPanel.productId,
      productId: currentPanel.productId,
      slug: currentPanel.slug,
      name: currentPanel.name,
      subtitle: currentPanel.fabricLabel,
      sectionSource: "Endless Saree",
      image: currentPanel.portraitImage,
      unitPricePaise: currentPanel.pricePaise,
    });
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1100);
  };

  return (
    <section
      ref={sectionRef}
      aria-label="One endless saree"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepPanel(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          stepPanel(1);
        }
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerEnter={() => {
        isInspectingRef.current = true;
      }}
      onPointerLeave={() => {
        isInspectingRef.current = false;
        onPointerUp();
      }}
      className="relative z-[2] flex w-full flex-col justify-between overflow-hidden px-4 pt-5 pb-10 md:px-[var(--gutter)] md:pt-8 md:pb-8 text-white select-none focus:outline-none"
      style={{
        height: "var(--section-h)",
        minHeight: 580,
        touchAction: "pan-y",
        background: webglActive
          ? "transparent"
          : "radial-gradient(ellipse at 50% 42%, #3a1118 0%, #1d0c0f 55%, var(--theatre) 100%)",
      }}
    >
      {/* Fallback Curved Ribbon Strip when WebGL is unavailable (only mounts when scrolled near viewport) */}
      {!webglActive && nearViewport && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden"
        >
          <div
            className="flex items-center gap-5 sm:gap-7 px-8 sm:px-14 py-6 sm:py-8 border-y-8 border-[#e2b65c]"
            style={{
              backgroundColor: "#630d1c",
              backgroundImage: `linear-gradient(120deg, rgba(84,12,24,0.34), rgba(50,8,16,0.42)), url('${versionedAvifUrl(ENDLESS_RIBBON_CLOTH_ASSET.path) ?? versionedMediaUrl(ENDLESS_RIBBON_CLOTH_ASSET.path)}')`,
              backgroundSize: "auto 100%",
              backgroundRepeat: "repeat-x",
              transform: "rotate(-7deg) scale(1.03)",
              boxShadow: "0 30px 70px rgba(0,0,0,0.68)",
            }}
          >
            {[-1, 0, 1].map((offset) => {
              const p =
                ENDLESS_PANELS[
                  (activeIndex + offset + ENDLESS_PANELS.length) % ENDLESS_PANELS.length
                ]!;
              return (
                <div
                  key={p.id}
                  className={`${
                    offset === 0 ? "block" : "hidden sm:block"
                  } relative overflow-hidden border-2 bg-[#24060c] transition-all duration-500 ${
                    offset === 0 ? "border-[#e2b65c]" : "border-[#b8862f]/75"
                  }`}
                  style={{
                    width:
                      offset === 0
                        ? "clamp(185px, 20vw, 270px)"
                        : "clamp(135px, 15vw, 205px)",
                    aspectRatio: "2 / 3",
                    transform: offset === 0 ? "scale(1.03)" : "scale(0.92)",
                  }}
                >
                  <div
                    className="h-full w-full transition-opacity duration-500"
                    style={{ opacity: offset === 0 ? 1 : 0.48 }}
                  >
                    <MediaSlot
                      src={p.portraitImage}
                      alt={`${p.name} campaign panel`}
                      skuLabel={p.productId}
                      fallbackLabel={p.name}
                      viewType="catalogue-card"
                      dark
                      className="h-full w-full !rounded-none !border-0"
                      imgClassName="h-full w-full object-cover object-top"
                    />
                  </div>
                  {offset !== 0 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(160deg, rgba(184,134,47,0.28) 0%, rgba(58,12,20,0.52) 100%)",
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Top Left Heading */}
      <div className="relative z-10 mx-auto w-full max-w-[1680px]">
        <span className="atelier-eyebrow atelier-eyebrow--dark">
          {BRAND.sectionCopy.endless.eyebrow}
        </span>
        <h2 className="atelier-heading atelier-heading--dark mt-1.5">
          {BRAND.sectionCopy.endless.title}{" "}
          <span className="shine-word--light block sm:inline">
            {BRAND.sectionCopy.endless.lead}
          </span>
        </h2>
      </div>

      {/* Bottom Controls & Focused Saree Panel Details */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1680px] flex-col sm:flex-row sm:items-end justify-between gap-4">
        {/* Bottom Left Navigation */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => stepPanel(-1)}
            aria-label="Previous panel on endless saree"
            className="icon-circle-btn !bg-[#251215]/90 !text-white !border-[#e2b65c]/45 hover:!border-[#e2b65c]"
          >
            ‹
          </button>
          <span data-testid="endless-counter" className="min-w-[60px] text-center text-sm font-medium text-white/85 tabular-nums">
            {activeIndex + 1} of {ENDLESS_PANELS.length}
          </span>
          <button
            type="button"
            onClick={() => stepPanel(1)}
            aria-label="Next panel on endless saree"
            className="icon-circle-btn !bg-[#251215]/90 !text-white !border-[#e2b65c]/45 hover:!border-[#e2b65c]"
          >
            ›
          </button>
        </div>

        {/* Bottom Right Active Saree Info */}
        <div className="flex flex-col items-start sm:items-end text-left sm:text-right drop-shadow-[0_4px_14px_rgba(0,0,0,0.75)]">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#e2b65c]">
            {currentPanel.fabricLabel}
          </span>
          <Link
            href={`/sarees/${currentPanel.slug}`}
            data-testid="endless-panel-name"
            className="mt-0.5 text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white hover:text-[#e2b65c] transition-colors"
          >
            {currentPanel.name}
          </Link>
          <p className="mt-1 max-w-sm text-xs sm:text-sm text-white/80">
            {currentPanel.line}
          </p>
          <p className="mt-1 text-lg font-extrabold text-white">
            {formatINR(currentPanel.pricePaise)}
          </p>
          <div className="mt-3 flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleAdd}
              data-testid="endless-add-btn"
              className="pill-btn pill-btn--kumkum"
            >
              <span>{addedPulse ? "Added" : "Add to bag"}</span>
              <span className="pill-btn__circle">{addedPulse ? "✓" : "+"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                toggleWishlist({
                  productId: currentPanel.productId,
                  slug: currentPanel.slug,
                  name: currentPanel.name,
                  category: currentPanel.fabricLabel,
                  pricePaise: currentPanel.pricePaise,
                  image: currentPanel.portraitImage,
                })
              }
              aria-label={isWishlisted ? `Remove ${currentPanel.name} from wishlist` : `Save ${currentPanel.name} to wishlist`}
              aria-pressed={isWishlisted}
              className="icon-circle-btn"
              style={{ color: isWishlisted ? "#8e1b2c" : "#15110d" }}
            >
              {isWishlisted ? "♥" : "♡"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import type * as THREE from "three";
import { MOOD_ROOMS } from "@/content/moods";
import { isApprovedMediaPath } from "@/content/shotRequests";
import { createThreeTexture } from "@/engine/imageLoader";
import { stepSpring, type SpringState } from "@/engine/springs";
import { stageCoordinator } from "@/engine/stage";
import { getInnerArchParams } from "./archGeometry";

export interface MoodSceneSlotDOM {
  apertureEl: HTMLElement | null;
  mobileApertureEl: HTMLElement | null;
  tieLeftPathEl: SVGPathElement | null;
  tieRightPathEl: SVGPathElement | null;
  tieLeftKnotEl: SVGCircleElement | null;
  tieRightKnotEl: SVGCircleElement | null;
  mobileTieLeftPathEl: SVGPathElement | null;
  mobileTieRightPathEl: SVGPathElement | null;
  mobileTieLeftKnotEl: SVGCircleElement | null;
  mobileTieRightKnotEl: SVGCircleElement | null;
}

const ARCH_GLSL_MASK = /* glsl */ `
  uniform vec2 uBoxSize;
  uniform float uClipPad;
  uniform float uInnerApexY;
  uniform float uInnerDomeH;

  float evalArchRoofT(float nxRaw) {
    float nx = clamp(nxRaw, 0.0, 1.0);
    if (nx < 0.44) {
      float u = nx / 0.44;
      float concave = pow(u, 0.62);
      float roundDown = 1.0 - sqrt(max(0.0, 1.0 - u * u));
      return 0.40 * (0.58 * concave + 0.42 * roundDown);
    }
    if (nx < 0.77) {
      float u = (nx - 0.44) / 0.33;
      float lobe = 1.0 - sqrt(max(0.0, 1.0 - u * u));
      return 0.40 + 0.31 * (0.14 * u + 0.86 * lobe);
    }
    float u = (nx - 0.77) / 0.23;
    float cheek = 1.0 - sqrt(max(0.0, 1.0 - u * u));
    return 0.71 + 0.29 * cheek;
  }

  float computeArchAlpha(vec2 boxUv, out float recessShade) {
    float px = boxUv.x * uBoxSize.x;
    float py = (1.0 - boxUv.y) * uBoxSize.y;
    float halfW = max(8.0, uBoxSize.x * 0.5 - uClipPad);
    float dx = abs(px - uBoxSize.x * 0.5);
    float nx = clamp(dx / halfW, 0.0, 1.0);
    float roofY = uInnerApexY + evalArchRoofT(nx) * uInnerDomeH;

    float insideX = smoothstep(halfW + 1.0, halfW - 0.6, dx);
    float insideTop = smoothstep(roofY - 1.0, roofY + 1.0, py);
    float insideBottom = smoothstep(uBoxSize.y + 0.8, uBoxSize.y - 0.8, py);
    float mask = insideX * insideTop * insideBottom;

    // Soft cast shadow from carved temple stone bezel onto recessed cloth & photo
    float edgeDistX = halfW - dx;
    float edgeDistTop = py - roofY;
    float sideSh = mix(0.68, 1.0, smoothstep(0.0, 26.0, edgeDistX));
    float topSh = mix(0.62, 1.0, smoothstep(0.0, 44.0, edgeDistTop));
    recessShade = sideSh * topSh;
    return mask;
  }
`;

const MOOD_PHOTO_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const MOOD_PHOTO_FRAGMENT = /* glsl */ `
  uniform sampler2D uPhotoTex;
  uniform float uHasPhoto;
  uniform vec2 uParallax;
  uniform float uOpen;
  uniform vec3 uAccent;
  ${ARCH_GLSL_MASK}

  varying vec2 vUv;

  void main() {
    float recessShade = 1.0;
    float alpha = computeArchAlpha(vUv, recessShade);
    if (alpha < 0.01) discard;

    vec3 col = mix(uAccent * 0.25, vec3(0.12, 0.06, 0.05), 0.55);
    if (uHasPhoto > 0.5) {
      float archAspect = uBoxSize.x / max(1.0, uBoxSize.y);
      float photoAspect = 0.6667; // 1200x1800 editorial plates
      vec2 coverUv = vUv;

      if (archAspect > photoAspect) {
        float scaleY = photoAspect / archAspect;
        // Upper-weighted crop (focus ~0.16 from top) so models' crowns and necklaces never clip
        float padTop = (1.0 - scaleY) * 0.16;
        coverUv.y = 1.0 - padTop - (1.0 - vUv.y) * scaleY;
      } else {
        float scaleX = archAspect / photoAspect;
        coverUv.x = 0.5 + (vUv.x - 0.5) * scaleX;
      }

      // Subtle depth zoom & pointer parallax inside opened arch
      float zoom = mix(1.0, 1.045, smoothstep(0.0, 1.0, uOpen));
      coverUv = (coverUv - vec2(0.5, 0.35)) / zoom + vec2(0.5, 0.35);
      coverUv += vec2(-uParallax.x * 0.018, uParallax.y * 0.014) * uOpen;
      coverUv = clamp(coverUv, vec2(0.002), vec2(0.998));

      vec3 texCol = texture2D(uPhotoTex, coverUv).rgb;
      float roomGlow = mix(0.28, 1.0, smoothstep(0.02, 0.55, uOpen));
      col = texCol * roomGlow * recessShade;
    }

    gl_FragColor = vec4(col, alpha);
  }
`;

const MOOD_CURTAIN_VERTEX = /* glsl */ `
  uniform vec2 uBoxSize;
  uniform float uClipPad;
  uniform float uTime;
  uniform float uOpen;
  uniform float uVel;
  uniform float uSide; // -1.0 = left curtain, +1.0 = right curtain

  varying vec2 vBoxUv;
  varying vec2 vClothUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vFoldDepth;
  varying float vWaistPinch;

  // Hourglass curtain inner span as fraction of arch width (0.506 closed -> 0.09..0.18 open waist)
  float curtainSpanAt(float v, float openAmt) {
    float upperSweep = mix(0.265, 0.088, smoothstep(1.0, 0.44, v));
    float lowerFlare = mix(0.088, 0.148, smoothstep(0.44, 0.0, v));
    float openSpan = v >= 0.44 ? upperSweep : lowerFlare;
    return mix(0.506, openSpan, smoothstep(0.0, 1.0, openAmt));
  }

  void main() {
    // uv.x: 0..1 across curtain mesh (0 = outer pillar wall, 1 = free center edge)
    // uv.y: 0..1 from sill (0) to crown apex (1)
    float s = uv.x;
    float v = uv.y;
    vClothUv = vec2(s, v);

    float span = curtainSpanAt(v, uOpen);
    float innerW = max(16.0, uBoxSize.x - uClipPad * 2.0);
    float wallX = uSide < 0.0 ? uClipPad : uBoxSize.x - uClipPad;
    float hemSwing = clamp(uVel * 0.85, -18.0, 18.0) * pow(1.0 - v, 1.45) * s * uSide;
    float px = clamp(wallX - uSide * (s * span * innerW + hemSwing * uSide), uClipPad - 2.0, uBoxSize.x - uClipPad + 2.0);
    float py = (1.0 - v) * uBoxSize.y;

    vBoxUv = vec2(px / uBoxSize.x, 1.0 - py / uBoxSize.y);

    // 3D folded cloth geometry preserving drape width as curtain gathers into tighter pleats
    float hangWeight = smoothstep(1.0, 0.12, v);
    float sidePhase = uSide < 0.0 ? 0.35 : 2.15;
    float baseFreq = 26.5;
    float gatherFreq = 44.0;
    float baseWave = sin(s * baseFreq + sidePhase);
    float detailWave = sin(s * gatherFreq + 1.1 - v * 2.2) * 0.34;
    float breath = sin(s * 14.0 + uTime * 0.72 + v * 2.4 + sidePhase) * 0.22 * hangWeight;

    float waistBand = exp(-pow((v - 0.44) * 5.8, 2.0));
    float waistPinch = waistBand * smoothstep(0.15, 0.95, uOpen);
    vWaistPinch = waistPinch;

    float foldAmp = mix(13.5, 16.5, uOpen) * (1.0 - waistPinch * 0.48) * (0.45 + 0.55 * hangWeight);
    float zDisp = (baseWave * 0.78 + detailWave + breath) * foldAmp - waistPinch * 7.5 * smoothstep(0.2, 1.0, s);

    // Analytical slope wrt physical pixels (steeper normal when curtain gathers into 1/4 width)
    float localWidthPx = max(8.0, span * innerW);
    float dZds = (cos(s * baseFreq + sidePhase) * baseFreq * 0.78 + cos(s * gatherFreq + 1.1 - v * 2.2) * gatherFreq * 0.34) * foldAmp;
    float slopeX = clamp(dZds / localWidthPx, -1.65, 1.65) * (-uSide);
    float slopeY = cos(v * 6.0) * 0.05;

    vNormal = normalize(normalMatrix * normalize(vec3(-slopeX, slopeY, 1.0)));
    vFoldDepth = baseWave;

    vec3 localPos = vec3(
      px - uBoxSize.x * 0.5,
      uBoxSize.y * 0.5 - py,
      zDisp
    );
    vec4 wp = modelMatrix * vec4(localPos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const MOOD_CURTAIN_FRAGMENT = /* glsl */ `
  uniform vec3 uWarp;
  uniform vec3 uWeft;
  uniform vec3 uZari;
  uniform vec3 uBorder;
  uniform float uMetallic;
  uniform float uSheen;
  uniform float uTime;
  uniform float uSide;
  uniform sampler2D uNormalMap;
  uniform sampler2D uBorderTex;
  uniform float uHasTextures;
  ${ARCH_GLSL_MASK}

  varying vec2 vBoxUv;
  varying vec2 vClothUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vFoldDepth;
  varying float vWaistPinch;

  // Woven Kanjivaram gold motifs (brick-staggered lotus chakras & curved teardrops) in cloth coordinates
  void evalSilkCurtainMotif(vec2 cu, out float goldMotif, out float jacquardTone) {
    goldMotif = 0.0;
    jacquardTone = 0.0;
    if (cu.y < 0.18 || cu.y > 0.94) return;

    float cols = 4.0;
    float rows = 9.4;
    vec2 scaled = vec2(cu.x * cols, cu.y * rows);
    if (uSide > 0.0) {
      scaled.x += 0.5;
      scaled.y += 0.5;
    }
    float rowIdx = floor(scaled.y);
    scaled.x += mod(rowIdx, 2.0) * 0.5;
    vec2 cellId = floor(scaled);
    vec2 p = fract(scaled) - 0.5;
    // Aspect-correct diamond/paisley coords (curtain is tall ~3:1 relative to single half width)
    p.y *= 1.35;

    float kind = mod(cellId.x + cellId.y, 2.0);
    if (kind < 0.5) {
      // Teardrop paisley (keri)
      vec2 q = p;
      q.x -= sin(clamp((q.y + 0.24) * 4.2, -1.5, 1.5)) * 0.065;
      float widthAtY = mix(0.175, 0.032, smoothstep(-0.20, 0.30, q.y));
      float d = length(vec2(q.x / max(0.032, widthAtY), (q.y - 0.02) / 0.27));
      float rim = smoothstep(1.0, 0.70, d);
      float core = smoothstep(0.52, 0.28, d);
      goldMotif = clamp(rim - core * 0.44, 0.0, 1.0) * 0.88;
    } else {
      // 8-petal floral lotus rudraksha butti
      float r = length(p);
      float a = atan(p.y, p.x);
      float petals = 0.038 * cos(a * 8.0);
      float star = smoothstep(0.195 + petals, 0.13 + petals, r);
      float centerDot = smoothstep(0.05, 0.025, r);
      goldMotif = clamp(star + centerDot * 0.25, 0.0, 1.0) * 0.90;
    }

    // Subtle tone-on-tone diagonal jacquard brocade diamond field between gold buttis
    vec2 jq = fract(cu * vec2(8.0, 22.0)) - 0.5;
    float dDia = abs(jq.x) + abs(jq.y);
    jacquardTone = smoothstep(0.46, 0.38, dDia) * smoothstep(0.18, 0.26, dDia) * 0.35;
  }

  void main() {
    float recessShade = 1.0;
    float archAlpha = computeArchAlpha(vBoxUv, recessShade);
    if (archAlpha < 0.01) discard;

    vec3 N = normalize(vNormal);
    if (uHasTextures > 0.5) {
      vec3 mapN = texture2D(uNormalMap, vec2(vClothUv.x * 8.0, vClothUv.y * 20.0)).xyz * 2.0 - 1.0;
      N = normalize(N + vec3(mapN.xy * 0.34, 0.0));
    }

    vec3 V = normalize(vec3(0.0, 0.0, 1200.0) - vWorldPos);
    vec3 L = normalize(vec3(-0.36, 0.52, 1.0));
    vec3 H = normalize(L + V);

    // Two-thread Kanjivaram warp/weft blend across each 3D fold ridge
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float flank = pow(1.0 - ndotv, 1.25);
    float microWeave = sin(vClothUv.x * 260.0) * sin(vClothUv.y * 340.0) * 0.05;
    vec3 silkBase = mix(uWarp, uWeft, clamp(flank * 0.88 + microWeave, 0.0, 1.0));

    float goldMotif = 0.0;
    float jacquardTone = 0.0;
    evalSilkCurtainMotif(vClothUv, goldMotif, jacquardTone);

    vec3 surfaceCol = mix(silkBase, mix(uWarp * 1.18, uZari * 0.52, 0.25), jacquardTone);
    float zariPresence = goldMotif * 0.92;

    // Luminous antique-gold Kanjivaram brocade hem tinted cleanly in each saree's selvedge palette
    float borderH = 0.165;
    if (vClothUv.y < borderH + 0.015) {
      float inBand = smoothstep(borderH + 0.01, borderH - 0.005, vClothUv.y);
      vec3 richBorderBg = mix(uWeft * 0.95, uBorder * 1.22, 0.42);
      if (uHasTextures > 0.5) {
        float bv = clamp(vClothUv.y / borderH, 0.0, 1.0);
        vec4 bTex = texture2D(uBorderTex, vec2(vClothUv.x * 2.1, bv));
        float bLuma = dot(bTex.rgb, vec3(0.30, 0.59, 0.11));
        float isGold = smoothstep(0.22, 0.58, max(bLuma, bTex.r - bTex.b * 0.35));
        vec3 bandCol = mix(richBorderBg, uZari * 1.14, isGold * 0.86);
        surfaceCol = mix(surfaceCol, bandCol, inBand);
        zariPresence = max(zariPresence, inBand * isGold * 0.95);
      } else {
        surfaceCol = mix(surfaceCol, richBorderBg, inBand * 0.9);
        zariPresence = max(zariPresence, inBand * 0.58);
      }
      // Crisp top zari piping line along border seam
      float topLine = smoothstep(0.008, 0.002, abs(vClothUv.y - borderH));
      zariPresence = max(zariPresence, topLine * 0.92);
    }

    // Center parting crevice shadow & tie-back waist shadow
    float seamShadow = 1.0 - smoothstep(0.91, 1.0, vClothUv.x) * 0.24;
    float waistCrease = 1.0 - vWaistPinch * 0.22;

    // Kajiya-Kay horizontal weft satin specular highlight
    vec3 T = normalize(vec3(1.0, 0.06 * sin(vClothUv.x * 16.0), -N.x));
    float tdotl = dot(T, L);
    float tdotv = dot(T, V);
    float sinTL = sqrt(max(0.0, 1.0 - tdotl * tdotl));
    float sinTV = sqrt(max(0.0, 1.0 - tdotv * tdotv));
    float aniso = pow(max(0.0, sinTL * sinTV + tdotl * tdotv), 24.0);

    float ndotl = clamp(dot(N, L) * 0.68 + 0.34, 0.0, 1.0);
    float valleyOcc = mix(0.68, 1.08, vFoldDepth * 0.5 + 0.5);

    vec3 zariLit =
      uZari * (0.42 + 0.95 * pow(max(0.0, dot(N, H)), 4.4)) +
      vec3(1.0, 0.95, 0.76) * pow(max(0.0, dot(N, H)), 24.0) * 0.45;

    vec3 lit = surfaceCol * (0.40 + 0.76 * ndotl) * valleyOcc;
    lit += mix(uWarp, vec3(1.0, 0.95, 0.88), 0.44) * aniso * 0.28 * uSheen;
    lit = mix(lit, zariLit * valleyOcc, zariPresence * (0.78 + uMetallic * 0.2));
    lit *= recessShade * seamShadow * waistCrease;

    gl_FragColor = vec4(lit, archAlpha);
  }
`;

export function mountMoodCurtainsScene(params: {
  sectionEl: HTMLElement;
  slotsRef: React.MutableRefObject<Record<string, MoodSceneSlotDOM>>;
  selectedIdRef: React.MutableRefObject<string>;
  parallaxRef: React.MutableRefObject<{ x: number; y: number }>;
  onWebGLState: (active: boolean) => void;
}): () => void {
  let disposed = false;
  let scene: THREE.Scene | null = null;
  let camera: THREE.OrthographicCamera | null = null;
  const photoTextures: (THREE.Texture | null)[] = Array(MOOD_ROOMS.length).fill(null);

  interface ArchRenderNode {
    id: string;
    group: THREE.Group;
    photoMesh: THREE.Mesh;
    photoMat: THREE.ShaderMaterial;
    leftMesh: THREE.Mesh;
    leftMat: THREE.ShaderMaterial;
    rightMesh: THREE.Mesh;
    rightMat: THREE.ShaderMaterial;
    spring: SpringState;
  }
  const nodes: ArchRenderNode[] = [];
  let sharedGeoPhoto: THREE.PlaneGeometry | null = null;
  let sharedGeoCurtain: THREE.PlaneGeometry | null = null;

  function computeCurtainSpanAt(v: number, openAmt: number): number {
    const t = Math.max(0, Math.min(1, openAmt));
    const smooth = t * t * (3 - 2 * t);
    const openSpan = v >= 0.44 ? 0.088 + ((v - 0.44) / 0.56) * 0.177 : 0.088 + ((0.44 - v) / 0.44) * 0.06;
    return 0.506 * (1 - smooth) + openSpan * smooth;
  }

  function updateTieRopeSvg(
    leftPath: SVGPathElement | null,
    rightPath: SVGPathElement | null,
    leftKnot: SVGCircleElement | null,
    rightKnot: SVGCircleElement | null,
    w: number,
    h: number,
    pad: number,
    openAmt: number
  ) {
    const show = openAmt > 0.08;
    const opacity = show ? Math.min(0.98, (openAmt - 0.08) / 0.4).toFixed(2) : "0";
    const innerW = Math.max(16, w - pad * 2);
    const waistY = h * 0.56; // v = 0.44 from bottom -> 0.56 from top
    const spanWaist = computeCurtainSpanAt(0.44, openAmt) * innerW;

    if (leftPath) {
      const x1 = pad - 1;
      const x2 = pad + spanWaist + 3;
      const midX = (x1 + x2) * 0.5;
      leftPath.setAttribute("d", `M ${x1.toFixed(1)} ${(waistY - 3).toFixed(1)} Q ${midX.toFixed(1)} ${(waistY + 9).toFixed(1)} ${x2.toFixed(1)} ${(waistY - 1).toFixed(1)}`);
      leftPath.style.opacity = opacity;
    }
    if (leftKnot) {
      leftKnot.setAttribute("cx", (pad + spanWaist + 2).toFixed(1));
      leftKnot.setAttribute("cy", (waistY - 0.5).toFixed(1));
      leftKnot.style.opacity = opacity;
    }
    if (rightPath) {
      const x1 = w - pad + 1;
      const x2 = w - pad - spanWaist - 3;
      const midX = (x1 + x2) * 0.5;
      rightPath.setAttribute("d", `M ${x1.toFixed(1)} ${(waistY - 3).toFixed(1)} Q ${midX.toFixed(1)} ${(waistY + 9).toFixed(1)} ${x2.toFixed(1)} ${(waistY - 1).toFixed(1)}`);
      rightPath.style.opacity = opacity;
    }
    if (rightKnot) {
      rightKnot.setAttribute("cx", (w - pad - spanWaist - 2).toFixed(1));
      rightKnot.setAttribute("cy", (waistY - 0.5).toFixed(1));
      rightKnot.style.opacity = opacity;
    }
  }

  const cleanup = stageCoordinator.register({
    id: "moods",
    element: params.sectionEl,
    usesWebGL: true,
    onWebGLState: params.onWebGLState,
    mountScene: async ({ THREE: THREE_MOD, getSharedTextures }) => {
      if (disposed) return;
      const rect = params.sectionEl.getBoundingClientRect();
      scene = new THREE_MOD.Scene();
      const halfW = Math.max(1, rect.width) * 0.5;
      const halfH = Math.max(1, rect.height) * 0.5;
      camera = new THREE_MOD.OrthographicCamera(-halfW, halfW, halfH, -halfH, -300, 300);
      camera.position.set(0, 0, 120);

      sharedGeoPhoto = new THREE_MOD.PlaneGeometry(1, 1, 1, 1);
      sharedGeoCurtain = new THREE_MOD.PlaneGeometry(1, 1, 22, 34);
      // Reparameterize unit UV [0..1] geometry cleanly (actual positions computed in vertex shader from uBoxSize)
      sharedGeoCurtain.translate(0.5, 0.5, 0);

      for (let i = 0; i < MOOD_ROOMS.length; i++) {
        const mood = MOOD_ROOMS[i]!;
        const m = mood.curtainMaterial;
        const initOpen = mood.id === params.selectedIdRef.current ? 1 : 0;

        const photoMat = new THREE_MOD.ShaderMaterial({
          vertexShader: MOOD_PHOTO_VERTEX,
          fragmentShader: MOOD_PHOTO_FRAGMENT,
          transparent: true,
          depthWrite: false,
          uniforms: {
            uPhotoTex: { value: null },
            uHasPhoto: { value: 0 },
            uParallax: { value: new THREE_MOD.Vector2(0, 0) },
            uOpen: { value: initOpen },
            uAccent: { value: new THREE_MOD.Color(mood.accentHex) },
            uBoxSize: { value: new THREE_MOD.Vector2(240, 620) },
            uClipPad: { value: 10 },
            uInnerApexY: { value: 36 },
            uInnerDomeH: { value: 120 },
          },
        });
        const photoMesh = new THREE_MOD.Mesh(sharedGeoPhoto, photoMat);
        photoMesh.position.z = -24;
        photoMesh.renderOrder = 0;

        const makeCurtainMat = (side: -1 | 1) =>
          new THREE_MOD.ShaderMaterial({
            vertexShader: MOOD_CURTAIN_VERTEX,
            fragmentShader: MOOD_CURTAIN_FRAGMENT,
            transparent: true,
            side: THREE_MOD.DoubleSide,
            uniforms: {
              uBoxSize: { value: new THREE_MOD.Vector2(240, 620) },
              uClipPad: { value: 10 },
              uInnerApexY: { value: 36 },
              uInnerDomeH: { value: 120 },
              uTime: { value: 0 },
              uOpen: { value: initOpen },
              uVel: { value: 0 },
              uSide: { value: side },
              uWarp: { value: new THREE_MOD.Color(m.warpHex) },
              uWeft: { value: new THREE_MOD.Color(m.weftHex) },
              uZari: { value: new THREE_MOD.Color(m.zariHex) },
              uBorder: { value: new THREE_MOD.Color(m.borderHex) },
              uMetallic: { value: m.metallic },
              uSheen: { value: m.sheenStrength },
              uNormalMap: { value: null },
              uBorderTex: { value: null },
              uHasTextures: { value: 0 },
            },
          });

        const leftMat = makeCurtainMat(-1);
        const rightMat = makeCurtainMat(1);
        const leftMesh = new THREE_MOD.Mesh(sharedGeoCurtain, leftMat);
        const rightMesh = new THREE_MOD.Mesh(sharedGeoCurtain, rightMat);
        leftMesh.frustumCulled = false;
        rightMesh.frustumCulled = false;
        leftMesh.renderOrder = 1;
        rightMesh.renderOrder = 2;

        const group = new THREE_MOD.Group();
        group.add(photoMesh, leftMesh, rightMesh);
        scene.add(group);

        nodes.push({
          id: mood.id,
          group,
          photoMesh,
          photoMat,
          leftMesh,
          leftMat,
          rightMesh,
          rightMat,
          spring: { value: initOpen, velocity: 0 },
        });
      }

      getSharedTextures()
        .then(({ normalMap, borderTex }) => {
          if (disposed) return;
          for (const node of nodes) {
            for (const mat of [node.leftMat, node.rightMat]) {
              mat.uniforms.uNormalMap!.value = normalMap;
              mat.uniforms.uBorderTex!.value = borderTex;
              mat.uniforms.uHasTextures!.value = normalMap && borderTex ? 1 : 0;
            }
          }
        })
        .catch(() => {});

      for (let i = 0; i < MOOD_ROOMS.length; i++) {
        const imgUrl = MOOD_ROOMS[i]!.womanImage;
        if (!isApprovedMediaPath(imgUrl)) continue;
        createThreeTexture(THREE_MOD, imgUrl)
          .then((tex) => {
            if (disposed) {
              tex.dispose();
              return;
            }
            photoTextures[i] = tex;
            const node = nodes[i];
            if (node) {
              node.photoMat.uniforms.uPhotoTex!.value = tex;
              node.photoMat.uniforms.uHasPhoto!.value = 1;
            }
          })
          .catch(() => {});
      }
    },
    drawFrame: (frame, ctx) => {
      if (!ctx || !scene || !camera) return;
      const { renderer, rect } = ctx;
      const halfW = Math.max(1, rect.width) * 0.5;
      const halfH = Math.max(1, rect.height) * 0.5;
      if (Math.abs(camera.right - halfW) > 0.5 || Math.abs(camera.top - halfH) > 0.5) {
        camera.left = -halfW;
        camera.right = halfW;
        camera.top = halfH;
        camera.bottom = -halfH;
        camera.updateProjectionMatrix();
      }

      const elapsed = Math.min(0.14, Math.max(0.001, frame.dt));
      const subSteps = Math.max(1, Math.min(6, Math.ceil(elapsed / 0.025)));
      const stepDt = elapsed / subSteps;
      const activeId = params.selectedIdRef.current;
      const px = params.parallaxRef.current.x;
      const py = params.parallaxRef.current.y;

      for (const node of nodes) {
        const target = node.id === activeId ? 1 : 0;
        if (frame.reducedMotion) {
          node.spring = { value: target, velocity: 0 };
        } else {
          for (let s = 0; s < subSteps; s++) {
            node.spring = stepSpring(node.spring, target, 175, 20, stepDt);
          }
        }

        const domSlot = params.slotsRef.current[node.id];
        const desktopRect = domSlot?.apertureEl?.getBoundingClientRect();
        const mobileRect = domSlot?.mobileApertureEl?.getBoundingClientRect();
        const useDesktop = Boolean(desktopRect && desktopRect.width > 8 && desktopRect.height > 8);
        const box = useDesktop ? desktopRect : mobileRect && mobileRect.width > 8 ? mobileRect : null;

        if (!box || box.right < rect.left - 40 || box.left > rect.right + 40) {
          node.group.visible = false;
          continue;
        }
        node.group.visible = true;

        const w = box.width;
        const h = box.height;
        const cx = box.left + w * 0.5 - rect.left - rect.width * 0.5;
        const cy = rect.height * 0.5 - (box.top + h * 0.5 - rect.top);

        // Orthographic pixel-locked scale keeps edges flush inside carved limestone bezel everywhere on screen
        node.group.position.set(cx, cy, 0);
        node.photoMesh.scale.set(w, h, 1);

        const { outer, innerSidePad, innerApexY, innerDomeH } = getInnerArchParams(w, h);
        const clipPad = Math.max(4, innerSidePad - 1.5);
        const bezelLeftPad = outer.outerInset + outer.bezelPad * 0.85;

        node.photoMat.uniforms.uBoxSize!.value.set(w, h);
        node.photoMat.uniforms.uClipPad!.value = clipPad;
        node.photoMat.uniforms.uInnerApexY!.value = innerApexY;
        node.photoMat.uniforms.uInnerDomeH!.value = innerDomeH;
        node.photoMat.uniforms.uOpen!.value = node.spring.value;
        node.photoMat.uniforms.uParallax!.value.set(px, py);

        for (const mat of [node.leftMat, node.rightMat]) {
          mat.uniforms.uBoxSize!.value.set(w, h);
          mat.uniforms.uClipPad!.value = clipPad;
          mat.uniforms.uInnerApexY!.value = innerApexY;
          mat.uniforms.uInnerDomeH!.value = innerDomeH;
          mat.uniforms.uTime!.value = frame.reducedMotion ? 0 : frame.time;
          mat.uniforms.uOpen!.value = node.spring.value;
          mat.uniforms.uVel!.value = node.spring.velocity;
        }

        if (domSlot) {
          if (useDesktop) {
            updateTieRopeSvg(
              domSlot.tieLeftPathEl,
              domSlot.tieRightPathEl,
              domSlot.tieLeftKnotEl,
              domSlot.tieRightKnotEl,
              w,
              h,
              bezelLeftPad,
              node.spring.value
            );
          } else {
            updateTieRopeSvg(
              domSlot.mobileTieLeftPathEl,
              domSlot.mobileTieRightPathEl,
              domSlot.mobileTieLeftKnotEl,
              domSlot.mobileTieRightKnotEl,
              w,
              h,
              bezelLeftPad,
              node.spring.value
            );
          }
        }
      }

      renderer.setClearColor(0xffffff, 1);
      renderer.clear(true, true, true);
      renderer.render(scene, camera);
    },
    disposeScene: () => {
      sharedGeoPhoto?.dispose();
      sharedGeoCurtain?.dispose();
      sharedGeoPhoto = null;
      sharedGeoCurtain = null;
      for (const n of nodes) {
        n.photoMat.dispose();
        n.leftMat.dispose();
        n.rightMat.dispose();
      }
      nodes.length = 0;
      photoTextures.forEach((t) => t?.dispose());
      scene = null;
    },
  });

  return () => {
    disposed = true;
    cleanup();
  };
}

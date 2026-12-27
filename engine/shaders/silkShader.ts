import type * as THREE from "three";
import type { SilkMaterial } from "@/content/schemas";

export interface SilkUniformOptions {
  primary: SilkMaterial;
  secondary?: SilkMaterial;
  isDarkRoom?: boolean;
  borderHeight?: number;
  foldProgress?: number;
  wipeActive?: boolean;
  gatherAmount?: number;
  weaveAdvance?: number;
}

export const SILK_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uFoldProgress;
  uniform float uWipeActive;
  uniform float uGatherAmount;
  uniform float uWaveAmplitude;
  uniform float uIsCurtain;
  uniform float uCurtainSide;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vFoldCrest;
  varying float vCreaseShadow;
  varying float vFoldPinch;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Hanging gravity drapes: broad sweeping vertical satin folds
    float hangWeight = smoothstep(1.0, 0.08, uv.y);
    float broadDrape = (sin(uv.x * 8.2 + 0.5) * 0.072 + sin(uv.x * 16.5 - 0.8) * 0.024) * (0.45 + 0.55 * hangWeight);
    float breath1 = sin(uv.x * 10.5 + uTime * 0.58 + uv.y * 1.9) * 0.028 * hangWeight;
    float breath2 = cos(uv.x * 19.2 - uTime * 0.44 + uv.y * 2.8) * 0.013 * hangWeight;

    // Gentle damped pointer depression
    float pointerDist = length(uv - (uPointer * 0.5 + 0.5));
    float pointerPush = exp(-pointerDist * 5.2) * 0.068;

    float foldCrest = 0.0;
    float creaseShadow = 0.0;
    float foldPinch = 0.0;

    // Continuous raised fold crest along uFoldProgress where old & new cloth meet
    if (uWipeActive > 0.5) {
      float dx = uv.x - uFoldProgress;
      float band = exp(-(dx * dx) * 145.0);
      foldCrest = band * 0.36;
      // Narrow crevice shadow right beside the raised lip makes both cloths meet cleanly
      creaseShadow = exp(-(dx * dx) * 650.0) * 0.34;
      // Subtle local gathering strictly in the flank of the fold (zero edge distortion!)
      foldPinch = -dx * exp(-(dx * dx) * 75.0) * 0.32;
      pos.z += foldCrest;
    }

    // Width-preserving gathering pleats for curtains
    if (uIsCurtain > 0.5) {
      float gatherFreq = mix(18.0, 42.0, uGatherAmount);
      float gatherAmp = mix(0.035, 0.11, uGatherAmount);
      float lag = sin(uTime * 1.4 + uCurtainSide * 1.2) * 0.022 * hangWeight;
      pos.z += (sin(uv.x * gatherFreq) * gatherAmp + lag) * hangWeight;
    }

    pos.z += (broadDrape + breath1 + breath2 + pointerPush) * uWaveAmplitude;

    // Analytical surface normals from deformed mesh derivatives
    float dDrapeDx = (cos(uv.x * 8.2 + 0.5) * 0.59 + cos(uv.x * 16.5 - 0.8) * 0.39) * (0.45 + 0.55 * hangWeight);
    float dWaveDx = cos(uv.x * 10.5 + uTime * 0.58 + uv.y * 1.9) * 0.29 * hangWeight;
    float dCrestDx = uWipeActive > 0.5
      ? -2.0 * (uv.x - uFoldProgress) * 145.0 * foldCrest * 0.075
      : 0.0;
    vec3 perturbedNormal = normalize(
      vec3(-(dDrapeDx + dWaveDx) * uWaveAmplitude + dCrestDx, 0.06 * cos(uv.y * 5.0), 1.0)
    );

    vFoldCrest = foldCrest + abs(broadDrape);
    vCreaseShadow = creaseShadow;
    vFoldPinch = foldPinch;
    vNormal = normalize(normalMatrix * perturbedNormal);

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const SILK_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uAspect;

  uniform vec3 uWarpA;
  uniform vec3 uWeftA;
  uniform vec3 uZariA;
  uniform vec3 uBorderA;
  uniform float uPatternA;

  uniform vec3 uWarpB;
  uniform vec3 uWeftB;
  uniform vec3 uZariB;
  uniform vec3 uBorderB;
  uniform float uPatternB;

  uniform float uFoldProgress;
  uniform float uWipeActive;
  uniform float uBorderHeight;
  uniform float uSheenStrength;
  uniform float uRoughness;
  uniform float uMetallic;
  uniform float uDarkRoom;

  uniform sampler2D uNormalMap;
  uniform sampler2D uBorderTex;
  uniform float uHasTextures;

  uniform sampler2D uOverlayTex;
  uniform float uHasOverlay;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vFoldCrest;
  varying float vCreaseShadow;
  varying float vFoldPinch;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // Aspect-locked textile motifs: paisleys + sparse gold lotus buttis matching ref 01
  void evalMotif(vec2 texUv, float patternId, out float goldMask, out float toneMask) {
    goldMask = 0.0;
    toneMask = 0.0;

    // Exclude lower border band
    if (texUv.y < uBorderHeight + 0.03) return;

    vec2 grid = vec2(texUv.x * 7.8 * uAspect, texUv.y * 5.2);
    vec2 cellId = floor(grid);
    vec2 cell = fract(grid) - 0.5;
    float seed = hash21(cellId);

    // Offset slightly per cell for organic handloom scatter
    cell += (vec2(hash21(cellId + 3.1), hash21(cellId + 7.4)) - 0.5) * 0.24;

    if (patternId > 0.5 && patternId < 1.5) {
      // Temple checks override
      float gx = smoothstep(0.035, 0.012, abs(cell.x));
      float gy = smoothstep(0.035, 0.012, abs(cell.y));
      goldMask = max(gx, gy) * 0.36;
      return;
    }

    if (seed < 0.28) {
      // Subtle tonal woven paisley in body dye
      vec2 p = cell * vec2(1.45, 0.92);
      p.x += sin(p.y * 3.5) * 0.12;
      float r = length(p);
      float rim = smoothstep(0.22, 0.175, r);
      float core = smoothstep(0.11, 0.075, r);
      toneMask = clamp(rim - core * 0.45, 0.0, 1.0);
    } else if (seed > 0.72) {
      // Small bright handwoven gold floral lotus butti
      vec2 p = cell * 1.35;
      float r = length(p);
      float petals = 0.035 * cos(atan(p.y, p.x) * 8.0);
      float star = smoothstep(0.15 + petals, 0.105 + petals, r);
      float core = smoothstep(0.045, 0.025, r);
      goldMask = clamp(star + core * 0.2, 0.0, 1.0) * 0.92;
    }
  }

  void main() {
    float sideSplit = smoothstep(uFoldProgress - 0.006, uFoldProgress + 0.006, vUv.x);
    float useRight = uWipeActive > 0.5 ? sideSplit : 0.0;

    vec3 warp = mix(uWarpA, uWarpB, useRight);
    vec3 weft = mix(uWeftA, uWeftB, useRight);
    vec3 zari = mix(uZariA, uZariB, useRight);
    vec3 borderCol = mix(uBorderA, uBorderB, useRight);
    float activePattern = useRight > 0.5 ? uPatternB : uPatternA;

    // Aspect-preserving material coordinates with subtle localized fold-flank squeeze
    vec2 matUv = vec2(vUv.x + vFoldPinch, vUv.y);

    vec3 N = normalize(vNormal);
    if (uHasTextures > 0.5) {
      vec3 mapN = texture2D(uNormalMap, vec2(matUv.x * 11.0 * uAspect, matUv.y * 11.0)).xyz * 2.0 - 1.0;
      N = normalize(N + vec3(mapN.xy * 0.34, 0.0));
    }

    vec3 V = normalize(cameraPosition - vWorldPos);
    // Soft key lamp from upper-left matching 01-hero.jpg
    vec3 L = normalize(vec3(-0.34 + uPointer.x * 0.16, 0.56 + uPointer.y * 0.12, 1.0));
    vec3 H = normalize(L + V);

    // 1. Two-thread optical mix: magenta warp on crests shifting smoothly into deep violet weft in fold flanks
    float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float flank = pow(1.0 - ndotv, 1.32);
    float microThread = sin(matUv.x * 320.0 * uAspect) * sin(matUv.y * 320.0);
    vec3 silkBase = mix(warp, weft, clamp(flank * 0.88 + microThread * 0.06, 0.0, 1.0));

    // 2. Ornate gold floral & temple-spire bottom border + body buttis
    float motifGold = 0.0;
    float motifTone = 0.0;
    evalMotif(matUv, activePattern, motifGold, motifTone);

    vec3 surfaceColor = mix(silkBase, mix(silkBase, zari, 0.32), motifTone * 0.45);
    float zariPresence = motifGold * 0.9;

    if (uHasTextures > 0.5 && matUv.y <= uBorderHeight + 0.025) {
      float borderV = clamp(matUv.y / max(0.01, uBorderHeight), 0.0, 1.0);
      vec4 bTex = texture2D(uBorderTex, vec2(matUv.x * 1.9 * uAspect, borderV));
      float bAlpha = bTex.a * smoothstep(uBorderHeight + 0.012, uBorderHeight - 0.004, matUv.y);
      float isGoldTex = smoothstep(0.32, 0.65, bTex.r - bTex.b * 0.4);
      vec3 tintedBorder = mix(borderCol * 0.82, zari * 1.12, isGoldTex);
      vec3 mixedBorder = mix(bTex.rgb * 0.7 + borderCol * 0.3, tintedBorder, 0.56);
      surfaceColor = mix(surfaceColor, mixedBorder, bAlpha);
      zariPresence = max(zariPresence, bAlpha * isGoldTex * 0.96);
    } else {
      float inBorder = smoothstep(uBorderHeight + 0.01, uBorderHeight - 0.01, matUv.y);
      surfaceColor = mix(surfaceColor, borderCol, inBorder * 0.88);
      zariPresence = max(zariPresence, inBorder * 0.62);
    }

    // 3. Stitched gold overlay lettering embedded cleanly onto the deforming cloth
    float letterMask = 0.0;
    if (uHasOverlay > 0.5) {
      vec4 oSample = texture2D(uOverlayTex, matUv);
      vec4 oShadow = texture2D(uOverlayTex, matUv + vec2(-0.0022, 0.0032));
      letterMask = oSample.a;
      float dropSh = clamp(oShadow.a - oSample.a * 0.65, 0.0, 1.0) * 0.45;
      surfaceColor *= (1.0 - dropSh);
    }

    // 4. Anisotropic Kajiya-Kay-style silk fibre highlight
    vec3 T = normalize(vec3(1.0, 0.07 * sin(matUv.x * 14.0), -N.x));
    float tdotl = dot(T, L);
    float tdotv = dot(T, V);
    float sinTL = sqrt(max(0.0, 1.0 - tdotl * tdotl));
    float sinTV = sqrt(max(0.0, 1.0 - tdotv * tdotv));
    float aniso = pow(max(0.0, sinTL * sinTV + tdotl * tdotv), mix(16.0, 44.0, 1.0 - uRoughness));

    float ndotl = clamp(dot(N, L) * 0.62 + 0.38, 0.0, 1.0);
    float shadeRoom = mix(1.0, 0.80, uDarkRoom);

    // 5. Metallic zari glints (subtle in turns, sparkling facing light)
    float glintNoise = hash21(floor(vec2(matUv.x * 540.0 * uAspect, matUv.y * 540.0)));
    float glint = smoothstep(0.87, 0.99, glintNoise) * pow(max(0.0, dot(N, H)), 22.0);
    vec3 zariLit = zari * (0.4 + 0.92 * pow(max(0.0, dot(N, H)), 4.6)) + vec3(1.0, 0.94, 0.72) * glint * 0.78;

    vec3 litSilk = surfaceColor * (0.45 + 0.72 * ndotl) * shadeRoom;
    litSilk += mix(warp, vec3(1.0, 0.94, 0.86), 0.42) * aniso * 0.28 * uSheenStrength;
    litSilk = mix(litSilk, zariLit, zariPresence * (0.76 + uMetallic * 0.22));

    if (letterMask > 0.01) {
      vec3 oCol = texture2D(uOverlayTex, matUv).rgb;
      vec3 litEmbroidery = oCol * (0.78 + 0.34 * ndotl) + vec3(1.0, 0.95, 0.75) * aniso * 0.24;
      litSilk = mix(litSilk, litEmbroidery, letterMask);
    }

    // Subtle fold valley shade + raised fold lip lighting
    float crestLift = uWipeActive > 0.5 ? exp(-pow((vUv.x - uFoldProgress) * 14.0, 2.0)) * 0.08 : 0.0;
    float foldShade = (1.0 - smoothstep(0.02, 0.16, vFoldCrest) * 0.1) * (1.0 - vCreaseShadow);
    gl_FragColor = vec4(litSilk * (foldShade + crestLift), 1.0);
  }
`;

export function createSilkShaderMaterial(
  THREE_MOD: typeof THREE,
  opts: SilkUniformOptions & {
    normalMap?: THREE.Texture | null;
    borderTex?: THREE.Texture | null;
    overlayTex?: THREE.Texture | null;
    isCurtain?: boolean;
    curtainSide?: number;
    waveAmplitude?: number;
    aspect?: number;
  }
): THREE.ShaderMaterial {
  const b = opts.secondary ?? opts.primary;
  const patternVal = (p: SilkMaterial["pattern"]) =>
    p === "temple-checks" ? 1.0 : p === "brocade-floral" ? 2.0 : 0.0;

  return new THREE_MOD.ShaderMaterial({
    vertexShader: SILK_VERTEX_SHADER,
    fragmentShader: SILK_FRAGMENT_SHADER,
    side: THREE_MOD.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uPointer: { value: new THREE_MOD.Vector2(0, 0) },
      uAspect: { value: opts.aspect ?? 1.778 },
      uFoldProgress: { value: opts.foldProgress ?? 0 },
      uWipeActive: { value: opts.wipeActive ? 1.0 : 0.0 },
      uGatherAmount: { value: opts.gatherAmount ?? 0 },
      uWaveAmplitude: { value: opts.waveAmplitude ?? 1.0 },
      uIsCurtain: { value: opts.isCurtain ? 1.0 : 0.0 },
      uCurtainSide: { value: opts.curtainSide ?? 1.0 },
      uWarpA: { value: new THREE_MOD.Color(opts.primary.warpHex) },
      uWeftA: { value: new THREE_MOD.Color(opts.primary.weftHex) },
      uZariA: { value: new THREE_MOD.Color(opts.primary.zariHex) },
      uBorderA: { value: new THREE_MOD.Color(opts.primary.borderHex) },
      uPatternA: { value: patternVal(opts.primary.pattern) },
      uWarpB: { value: new THREE_MOD.Color(b.warpHex) },
      uWeftB: { value: new THREE_MOD.Color(b.weftHex) },
      uZariB: { value: new THREE_MOD.Color(b.zariHex) },
      uBorderB: { value: new THREE_MOD.Color(b.borderHex) },
      uPatternB: { value: patternVal(b.pattern) },
      uBorderHeight: { value: opts.borderHeight ?? 0.125 },
      uSheenStrength: { value: opts.primary.sheenStrength },
      uRoughness: { value: opts.primary.roughness },
      uMetallic: { value: opts.primary.metallic },
      uDarkRoom: { value: opts.isDarkRoom ? 1.0 : 0.0 },
      uNormalMap: { value: opts.normalMap ?? null },
      uBorderTex: { value: opts.borderTex ?? null },
      uHasTextures: { value: opts.normalMap && opts.borderTex ? 1.0 : 0.0 },
      uOverlayTex: { value: opts.overlayTex ?? null },
      uHasOverlay: { value: opts.overlayTex ? 1.0 : 0.0 },
    },
  });
}

import type * as THREE from "three";
import { createThreeTexture } from "@/engine/imageLoader";

export const BRIDAL_LAMP_X_DESKTOP = [7.4, 20.4, 33.7, 50, 66.3, 79.6, 92.6] as const;
export const BRIDAL_LAMP_X_MOBILE = [8.4, 22.3, 36.1, 50, 63.9, 77.7, 91.6] as const;

const BRIDAL_CORRIDOR_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BRIDAL_CORRIDOR_FRAGMENT = /* glsl */ `
  uniform sampler2D uCorridorTex;
  uniform sampler2D uMobileCorridorTex;
  uniform float uHasDesktopTex;
  uniform float uHasMobileTex;
  uniform float uUseMobile;
  uniform float uTime;
  uniform vec2 uAspect;
  uniform vec3 uLights[8]; // xy = uv position (0..1), z = intensity

  varying vec2 vUv;

  void main() {
    float viewAspect = max(0.32, uAspect.x);
    bool mobileMode = uUseMobile > 0.5 && uHasMobileTex > 0.5;
    float imgAspect = mobileMode ? (900.0 / 1950.0) : 2.0;

    vec2 coverScale = viewAspect < imgAspect
      ? vec2(viewAspect / imgAspect, 1.0)
      : vec2(1.0, imgAspect / viewAspect);
    vec2 texUv = clamp((vUv - 0.5) * coverScale + 0.5, 0.001, 0.999);

    vec3 baseCol = mobileMode
      ? texture2D(uMobileCorridorTex, texUv).rgb
      : (uHasDesktopTex > 0.5 ? texture2D(uCorridorTex, texUv).rgb : vec3(0.16, 0.10, 0.08));

    // Relief gradients derived directly from stonework luminance so all 8 flames graze carved pillars
    float eps = 0.0025;
    vec3 rightCol = mobileMode
      ? texture2D(uMobileCorridorTex, clamp(texUv + vec2(eps, 0.0), 0.001, 0.999)).rgb
      : texture2D(uCorridorTex, clamp(texUv + vec2(eps, 0.0), 0.001, 0.999)).rgb;
    vec3 upCol = mobileMode
      ? texture2D(uMobileCorridorTex, clamp(texUv + vec2(0.0, eps), 0.001, 0.999)).rgb
      : texture2D(uCorridorTex, clamp(texUv + vec2(0.0, eps), 0.001, 0.999)).rgb;

    float gx = dot(baseCol - rightCol, vec3(0.3, 0.59, 0.11));
    float gy = dot(baseCol - upCol, vec3(0.3, 0.59, 0.11));
    vec3 N = normalize(vec3(gx * 4.5, gy * 3.8, 1.0));

    // Balanced pre-dawn temple ambient + progressive mandapa bounce so carved stonework remains legible
    float litSum = 0.0;
    for (int i = 0; i < 7; i++) {
      litSum += clamp(uLights[i].z - 0.04, 0.0, 1.0);
    }
    float mandapaGlow = clamp(litSum / 3.2, 0.0, 1.0);
    vec3 totalLight = vec3(0.30, 0.23, 0.19) + vec3(0.24, 0.18, 0.13) * mandapaGlow;

    for (int i = 0; i < 8; i++) {
      vec3 light = uLights[i];
      if (light.z <= 0.005) continue;
      vec2 delta = (vec2(light.x, light.y) - vUv) * uAspect;
      float dist = length(delta);
      float flicker = 0.96 + 0.04 * sin(uTime * 10.5 + float(i) * 2.1);
      float falloff = i == 7 ? 2.15 : 1.42;
      float atten = exp(-dist * falloff) * light.z * flicker;
      vec3 L = normalize(vec3(delta, 0.56));
      float ndotl = clamp(dot(N, L) * 0.60 + 0.40, 0.0, 1.0);
      vec3 flameTint = i == 7 ? vec3(1.04, 0.90, 0.66) : vec3(1.02, 0.87, 0.62);
      totalLight += flameTint * atten * (0.56 + 0.66 * ndotl);
    }

    // Filmic shoulder roll-off keeps carved stone sandstone warm champagne-amber without crushed mud
    vec3 litRaw = baseCol * totalLight;
    vec3 finalCol = clamp(litRaw / (vec3(1.0) + litRaw * 0.28), 0.0, 1.15);
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

export interface BridalCorridorSceneHandle {
  updateLights: (litLamps: readonly boolean[], activeLamp: number, flameUv: { x: number; y: number }, pointerInside: boolean) => void;
  mountScene: (THREE_MOD: typeof THREE, sectionEl: HTMLElement) => Promise<void>;
  drawFrame: (dt: number, time: number, reducedMotion: boolean, renderer: THREE.WebGLRenderer, rect: DOMRect) => void;
  dispose: () => void;
}

/**
 * Encapsulates the 8-light pre-dawn sandstone corridor shader for Section 08 ("The Bridal Collection.").
 * Combines genuine desktop/mobile corridor stonework photography with luminance-derived stonework normals
 * illuminated simultaneously by the 7 brass oil lamps and the visitor's carried diya flame.
 */
export function createBridalCorridorScene(): BridalCorridorSceneHandle {
  let scene: THREE.Scene | null = null;
  let camera: THREE.OrthographicCamera | null = null;
  let mat: THREE.ShaderMaterial | null = null;
  let mesh: THREE.Mesh | null = null;
  let desktopTex: THREE.Texture | null = null;
  let mobileTex: THREE.Texture | null = null;
  let disposed = false;

  const targetLit = new Array<number>(7).fill(0);
  const currentIntensities = new Array<number>(7).fill(0);
  const pointerFlame = { x: 0.5, y: 0.62, intensity: 0.68 };

  return {
    updateLights(litLamps, activeLamp, flameUv, pointerInside) {
      for (let i = 0; i < 7; i++) {
        targetLit[i] = litLamps[i] ? (i === activeLamp ? 1.38 : 1.12) : 0.03;
      }
      pointerFlame.x = flameUv.x;
      pointerFlame.y = flameUv.y;
      pointerFlame.intensity = pointerInside ? 0.96 : 0.58;
    },

    async mountScene(THREE_MOD, sectionEl) {
      if (disposed) return;
      const rect = sectionEl.getBoundingClientRect();

      scene = new THREE_MOD.Scene();
      camera = new THREE_MOD.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      const lightUniforms = Array.from({ length: 8 }, (_, idx) => {
        if (idx < 7) return new THREE_MOD.Vector3(BRIDAL_LAMP_X_DESKTOP[idx]! / 100, 0.22, 0.03);
        return new THREE_MOD.Vector3(0.5, 0.5, 0.68);
      });

      mat = new THREE_MOD.ShaderMaterial({
        vertexShader: BRIDAL_CORRIDOR_VERTEX,
        fragmentShader: BRIDAL_CORRIDOR_FRAGMENT,
        uniforms: {
          uCorridorTex: { value: null },
          uMobileCorridorTex: { value: null },
          uHasDesktopTex: { value: 0 },
          uHasMobileTex: { value: 0 },
          uUseMobile: { value: rect.width < 768 ? 1 : 0 },
          uTime: { value: 0 },
          uAspect: {
            value: new THREE_MOD.Vector2(Math.max(1, rect.width) / Math.max(1, rect.height), 1),
          },
          uLights: { value: lightUniforms },
        },
      });

      mesh = new THREE_MOD.Mesh(new THREE_MOD.PlaneGeometry(2, 2), mat);
      scene.add(mesh);

      const desktopPromise = createThreeTexture(THREE_MOD, "/media/bridal/corridor-bg.webp")
        .then((tex) => {
          if (disposed || !mat) return;
          desktopTex = tex;
          mat.uniforms.uCorridorTex!.value = tex;
          mat.uniforms.uHasDesktopTex!.value = 1;
        })
        .catch(() => {});

      const mobilePromise = createThreeTexture(THREE_MOD, "/media/bridal/corridor-mobile-bg.webp")
        .then((tex) => {
          if (disposed || !mat) return;
          mobileTex = tex;
          mat.uniforms.uMobileCorridorTex!.value = tex;
          mat.uniforms.uHasMobileTex!.value = 1;
        })
        .catch(() => {});

      await Promise.all([desktopPromise, mobilePromise]);
    },

    drawFrame(dt, time, reducedMotion, renderer, rect) {
      if (!scene || !camera || !mat) return;
      const isMobile = rect.width < 768;
      mat.uniforms.uUseMobile!.value = isMobile ? 1 : 0;
      mat.uniforms.uAspect!.value.set(rect.width / Math.max(1, rect.height), 1);

      const lights = mat.uniforms.uLights!.value as THREE.Vector3[];
      const xPcts = isMobile ? BRIDAL_LAMP_X_MOBILE : BRIDAL_LAMP_X_DESKTOP;
      const lampYUv = isMobile ? 0.25 : 0.2;

      for (let i = 0; i < 7; i++) {
        const target = targetLit[i] ?? 0.03;
        const cur = currentIntensities[i] ?? 0;
        const next = reducedMotion
          ? target
          : cur + (target - cur) * Math.min(1, dt * 5.6);
        currentIntensities[i] = next;
        lights[i]!.set(xPcts[i]! / 100, lampYUv, next);
      }

      lights[7]!.set(pointerFlame.x, 1 - pointerFlame.y, pointerFlame.intensity);
      mat.uniforms.uTime!.value = reducedMotion ? 0 : time;

      renderer.setClearColor(0x120907, 1);
      renderer.clear(true, true, true);
      renderer.render(scene, camera);
    },

    dispose() {
      disposed = true;
      mesh?.geometry.dispose();
      mat?.dispose();
      desktopTex?.dispose();
      mobileTex?.dispose();
      scene = null;
    },
  };
}

import type * as THREE from "three";
import { versionedMediaUrl } from "@/lib/mediaVersion";

interface QueuedTexture {
  url: string;
  resolve: (bitmap: ImageBitmap | HTMLImageElement) => void;
  reject: (err: unknown) => void;
}

const decodedCache = new Map<string, ImageBitmap | HTMLImageElement>();
const inFlight = new Map<string, Promise<ImageBitmap | HTMLImageElement>>();
const uploadQueue: QueuedTexture[] = [];
let draining = false;

async function decodeOffMainThread(url: string): Promise<ImageBitmap | HTMLImageElement> {
  const existing = decodedCache.get(url);
  if (existing) return existing;

  const pending = inFlight.get(url);
  if (pending) return pending;

  const promise = (async () => {
    if (typeof createImageBitmap === "function" && typeof fetch === "function") {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Failed image fetch: ${url} (${res.status})`);
        const blob = await res.blob();
        const bitmap = await createImageBitmap(blob, {
          imageOrientation: "flipY",
        });
        decodedCache.set(url, bitmap);
        return bitmap;
      } catch {
        // Fall through to HTMLImageElement
      }
    }

    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => res(el);
      el.onerror = rej;
      el.src = url;
    });
    decodedCache.set(url, img);
    return img;
  })();

  inFlight.set(url, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(url);
  }
}

function drainQueueOnce() {
  draining = false;
  const next = uploadQueue.shift();
  if (!next) return;
  decodeOffMainThread(next.url).then(next.resolve, next.reject);
  if (uploadQueue.length > 0) {
    scheduleDrain();
  }
}

function scheduleDrain() {
  if (draining) return;
  draining = true;
  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    window.requestIdleCallback(() => drainQueueOnce(), { timeout: 80 });
  } else if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(() => drainQueueOnce());
  } else {
    setTimeout(() => drainQueueOnce(), 16);
  }
}

/**
 * Decodes immediately when cached or requested eagerly for active viewport scenes,
 * or schedules one image per idle moment so background prefetching never hitches scrolling.
 */
export function loadBitmapQueued(
  rawUrl: string,
  options?: { bypassQueue?: boolean }
): Promise<ImageBitmap | HTMLImageElement> {
  const url = versionedMediaUrl(rawUrl);
  const cached = decodedCache.get(url);
  if (cached) return Promise.resolve(cached);
  if (options?.bypassQueue) {
    return decodeOffMainThread(url);
  }
  return new Promise((resolve, reject) => {
    uploadQueue.push({ url, resolve, reject });
    scheduleDrain();
  });
}

export async function createThreeTexture(
  THREE_MOD: typeof THREE,
  url: string,
  options?: { repeat?: boolean; srgb?: boolean; bypassQueue?: boolean }
): Promise<THREE.Texture> {
  const source = await loadBitmapQueued(url, { bypassQueue: options?.bypassQueue });
  const texture = new THREE_MOD.Texture(source);
  texture.needsUpdate = true;
  texture.flipY = true;
  texture.colorSpace = options?.srgb === false ? THREE_MOD.NoColorSpace : THREE_MOD.SRGBColorSpace;
  if (options?.repeat) {
    texture.wrapS = THREE_MOD.RepeatWrapping;
    texture.wrapT = THREE_MOD.RepeatWrapping;
  } else {
    texture.wrapS = THREE_MOD.ClampToEdgeWrapping;
    texture.wrapT = THREE_MOD.ClampToEdgeWrapping;
  }
  texture.anisotropy = 4;
  return texture;
}

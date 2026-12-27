export const MEDIA_CACHE_VERSION = "20261226c";

/**
 * Appends a deterministic cache-busting query token to local /media/ URLs so browsers
 * that previously cached static assets under older immutable headers immediately
 * revalidate and display updated editorial portraits instead of stale illustrations.
 */
export function versionedMediaUrl(src: string, extraToken?: number): string {
  if (!src) return src;
  const needsVersion = src.startsWith("/media/");
  const sep = src.includes("?") ? "&" : "?";
  let result = needsVersion ? `${src}${sep}v=${MEDIA_CACHE_VERSION}` : src;
  if (extraToken && extraToken > 0) {
    result = `${result}${result.includes("?") ? "&" : "?"}r=${extraToken}`;
  }
  return result;
}

/**
 * Derives the companion AVIF asset path for local /media/*.webp photography
 * so modern browsers negotiate smaller AVIF transfers while preserving <img src="*.webp">.
 */
export function versionedAvifUrl(src: string, extraToken?: number): string | null {
  if (!src || !src.startsWith("/media/") || !/\.webp(\?.*)?$/i.test(src)) {
    return null;
  }
  const avifPath = src.replace(/\.webp(\?.*)?$/i, ".avif$1");
  return versionedMediaUrl(avifPath, extraToken);
}

let cachedAvifSupport: boolean | null = null;
let avifProbePromise: Promise<boolean> | null = null;

/**
 * Resolves cached client AVIF support using an inline minimal image decode (no network).
 * Used by JS image preloaders so they warm the same format (<picture> source) the DOM displays.
 */
export async function detectAvifSupport(): Promise<boolean> {
  if (cachedAvifSupport !== null) return cachedAvifSupport;
  if (typeof window === "undefined" || typeof Image === "undefined") return false;
  if (!avifProbePromise) {
    avifProbePromise = new Promise<boolean>((resolve) => {
      const img = new Image();
      img.onload = () => {
        cachedAvifSupport = img.width > 0 && img.height > 0;
        resolve(cachedAvifSupport);
      };
      img.onerror = () => {
        cachedAvifSupport = false;
        resolve(false);
      };
      img.src =
        "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=";
    });
  }
  return avifProbePromise;
}

export async function resolvePreferredPreloadUrl(
  src: string,
  extraToken?: number
): Promise<string> {
  const avifUrl = versionedAvifUrl(src, extraToken);
  if (avifUrl && (await detectAvifSupport())) {
    return avifUrl;
  }
  return versionedMediaUrl(src, extraToken);
}

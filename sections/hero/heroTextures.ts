import type * as THREE from "three";
import { createThreeTexture } from "@/engine/imageLoader";

export async function createImageTextureSafe(
  THREE_MOD: typeof THREE,
  url: string,
  options?: { repeat?: boolean; srgb?: boolean }
): Promise<THREE.Texture> {
  return createThreeTexture(THREE_MOD, url, options);
}

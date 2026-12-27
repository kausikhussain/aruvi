"use client";

import React, { useEffect, useRef } from "react";
import { stageCoordinator } from "@/engine/stage";

/**
 * Single unified fullscreen WebGL canvas shared by Hero, Endless Saree,
 * Bridal Corridor, The Loom, and Footer via viewport scissor rendering.
 * Keeps total GPU WebGL contexts across the entire page to at most 1.
 */
export function SharedStageCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvasRef.current;
    stageCoordinator.attachCanvas(el);
    return () => {
      stageCoordinator.attachCanvas(null);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="shared-webgl-canvas"
      className="pointer-events-none fixed inset-0 z-[1] h-full w-full block"
    />
  );
}

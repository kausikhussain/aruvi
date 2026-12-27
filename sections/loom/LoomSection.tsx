"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type * as THREE from "three";
import { BRAND } from "@/config/brand";
import { LOOM_SILKS } from "@/content/loom";
import type { LoomSilk } from "@/content/schemas";
import { computeDiscount, formatINR } from "@/lib/pricing";
import { stageCoordinator } from "@/engine/stage";
import { useAtelierStore } from "@/store/atelierStore";
import {
  advanceLoomWeaveRows,
  createInitialWovenRows,
  INITIAL_WOVEN_ROWS,
  paintRowMemoryToCanvas,
  summarizeWovenRows,
  TOTAL_CLOTH_ROWS,
  type WovenRow,
} from "./loomEngine";

export function LoomSection() {
  const addBundleToBag = useAtelierStore((s) => s.addBundleToBag);

  const [borderSilk, setBorderSilk] = useState<LoomSilk | null>(LOOM_SILKS[0]!);
  const [bodySilk, setBodySilk] = useState<LoomSilk | null>(LOOM_SILKS[3]!);
  const [palluSilk, setPalluSilk] = useState<LoomSilk | null>(null);
  const [wovenCount, setWovenCount] = useState<number>(INITIAL_WOVEN_ROWS);
  const [wovenHistoryAttr, setWovenHistoryAttr] = useState<string>(() =>
    summarizeWovenRows(createInitialWovenRows())
  );
  const [throwCount, setThrowCount] = useState<number>(0);
  const [finished, setFinished] = useState<boolean>(false);
  const [webglActive, setWebglActive] = useState<boolean>(false);
  const [shuttleSide, setShuttleSide] = useState<-1 | 1>(-1);
  const [addedPulse, setAddedPulse] = useState<boolean>(false);

  const sectionRef = useRef<HTMLElement>(null);
  const loomViewportRef = useRef<HTMLDivElement>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement>(null);
  const clothTextureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clothThreeTexRef = useRef<THREE.CanvasTexture | null>(null);

  const rowsRef = useRef<WovenRow[]>(createInitialWovenRows());
  const shuttleTargetRef = useRef(-1);
  const shuttleCurrentRef = useRef(-1);
  const reedBeatRef = useRef(0);
  const lastCrossDirRef = useRef<"left" | "right" | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    finishedRef.current = finished;
  }, [finished]);

  // Rebuild cloth canvas texture whenever woven rows advance
  const repaintCloth = useCallback((count: number) => {
    if (clothTextureCanvasRef.current) {
      paintRowMemoryToCanvas(clothTextureCanvasRef.current, rowsRef.current, count);
      if (clothThreeTexRef.current) {
        clothThreeTexRef.current.needsUpdate = true;
      }
    }
    if (fallbackCanvasRef.current) {
      paintRowMemoryToCanvas(fallbackCanvasRef.current, rowsRef.current, count);
    }
  }, []);

  // Throw the shuttle: advances weaving by 6 rows remembering CURRENTLY chosen silks!
  const throwShuttle = useCallback(() => {
    if (finishedRef.current) return;
    const b = borderSilk ?? LOOM_SILKS[0]!;
    const bd = bodySilk ?? LOOM_SILKS[3]!;
    const p = palluSilk ?? LOOM_SILKS[5]!;

    const workingRows = [...rowsRef.current];
    const advanced = advanceLoomWeaveRows({
      rows: workingRows,
      wovenCount: workingRows.length,
      border: b,
      body: bd,
      pallu: p,
      batchSize: 6,
    });
    if (workingRows.length > TOTAL_CLOTH_ROWS) {
      workingRows.splice(0, workingRows.length - TOTAL_CLOTH_ROWS);
    }
    rowsRef.current = workingRows;

    setShuttleSide((s) => {
      const nextSide = s === -1 ? 1 : -1;
      shuttleTargetRef.current = nextSide;
      return nextSide;
    });
    reedBeatRef.current = 1.0;
    setThrowCount((c) => c + 1);
    setWovenCount(advanced.nextCount);
    setWovenHistoryAttr(summarizeWovenRows(workingRows));
    repaintCloth(advanced.nextCount);
  }, [borderSilk, bodySilk, palluSilk, repaintCloth]);

  // Select silk into next open slot (Border -> Body -> Pallu)
  const handleSelectSwatch = (silk: LoomSilk) => {
    if (finished) return;
    if (!borderSilk) {
      setBorderSilk(silk);
      return;
    }
    if (!bodySilk) {
      setBodySilk(silk);
      return;
    }
    if (!palluSilk) {
      setPalluSilk(silk);
      // Automatically complete weaving and lift finished saree after all 3 silks are selected!
      const b = borderSilk;
      const bd = bodySilk;
      const p = silk;
      const nextRows = [...rowsRef.current];
      for (let k = 0; k < 18; k++) {
        nextRows.push({
          border: b,
          body: bd,
          pallu: p,
          rowIndex: nextRows.length,
        });
      }
      if (nextRows.length > TOTAL_CLOTH_ROWS) {
        nextRows.splice(0, nextRows.length - TOTAL_CLOTH_ROWS);
      }
      rowsRef.current = nextRows;
      setWovenCount(nextRows.length);
      setWovenHistoryAttr(summarizeWovenRows(nextRows));
      repaintCloth(nextRows.length);
      window.setTimeout(() => setFinished(true), 460);
      return;
    }
    // If all 3 filled, update pallu slot
    setPalluSilk(silk);
  };

  const resetLoom = () => {
    setFinished(false);
    setBorderSilk(null);
    setBodySilk(null);
    setPalluSilk(null);
    setThrowCount(0);
    const fresh = createInitialWovenRows();
    rowsRef.current = fresh;
    setWovenCount(INITIAL_WOVEN_ROWS);
    setWovenHistoryAttr(summarizeWovenRows(fresh));
    repaintCloth(INITIAL_WOVEN_ROWS);
  };

  // Register 3D Wooden Loom Scene onto the single unified StageCoordinator
  useEffect(() => {
    const sectionEl = sectionRef.current;
    const hostEl = loomViewportRef.current;
    if (!sectionEl || !hostEl) return;

    const texCanvas = document.createElement("canvas");
    texCanvas.width = 1024;
    texCanvas.height = 1024;
    clothTextureCanvasRef.current = texCanvas;
    paintRowMemoryToCanvas(texCanvas, rowsRef.current, INITIAL_WOVEN_ROWS);

    if (!stageCoordinator.isWebGLAllowed()) return;

    let disposed = false;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let loomGroup: THREE.Group | null = null;
    let shuttleMesh: THREE.Mesh | null = null;
    let reedMesh: THREE.Mesh | null = null;
    let hangingClothMesh: THREE.Mesh | null = null;
    let floatingSareeMesh: THREE.Mesh | null = null;

    const cleanup = stageCoordinator.register({
      id: "loom",
      element: sectionEl,
      getViewportEl: () => loomViewportRef.current,
      usesWebGL: true,
      onWebGLState: setWebglActive,
      mountScene: async ({ THREE: THREE_MOD }) => {
        if (disposed) return;

        const rect = hostEl.getBoundingClientRect();
        scene = new THREE_MOD.Scene();
        camera = new THREE_MOD.PerspectiveCamera(
          38,
          Math.max(1, rect.width) / Math.max(1, rect.height),
          0.1,
          30
        );
        camera.position.set(0, 0.72, 4.35);
        camera.lookAt(0, -0.08, 0);

        const amb = new THREE_MOD.AmbientLight(0xfff5e4, 0.9);
        const keyLight = new THREE_MOD.DirectionalLight(0xffe9c7, 1.35);
        keyLight.position.set(2.5, 4.0, 4.2);
        const fillLight = new THREE_MOD.DirectionalLight(0xf6d5b2, 0.55);
        fillLight.position.set(-2.5, 1.2, 2.5);
        scene.add(amb, keyLight, fillLight);

        loomGroup = new THREE_MOD.Group();
        scene.add(loomGroup);

        // Natural grained Indian rosewood / teak texture instead of flat plastic wood color
        const woodCanvas = document.createElement("canvas");
        woodCanvas.width = 256;
        woodCanvas.height = 256;
        const wCtx = woodCanvas.getContext("2d");
        if (wCtx) {
          wCtx.fillStyle = "#6c3c1b";
          wCtx.fillRect(0, 0, 256, 256);
          for (let y = 0; y < 256; y += 2) {
            const tone = Math.sin(y * 0.14) * 14 + Math.cos(y * 0.43) * 8;
            wCtx.fillStyle = `rgb(${Math.round(108 + tone)}, ${Math.round(60 + tone * 0.65)}, ${Math.round(28 + tone * 0.35)})`;
            wCtx.fillRect(0, y, 256, 2);
          }
        }
        const woodTex = new THREE_MOD.CanvasTexture(woodCanvas);
        woodTex.colorSpace = THREE_MOD.SRGBColorSpace;
        woodTex.wrapS = THREE_MOD.RepeatWrapping;
        woodTex.wrapT = THREE_MOD.RepeatWrapping;

        const teakMat = new THREE_MOD.MeshStandardMaterial({
          map: woodTex,
          color: 0xffffff,
          roughness: 0.56,
          metalness: 0.05,
        });

        // Timber Uprights, Top Crossbeams, Front Cloth Beam
        const leftPost = new THREE_MOD.Mesh(new THREE_MOD.BoxGeometry(0.14, 2.8, 0.14), teakMat);
        leftPost.position.set(-1.35, 0.15, 0.25);
        const rightPost = leftPost.clone();
        rightPost.position.x = 1.35;

        const backLeft = leftPost.clone();
        backLeft.position.set(-1.35, 0.55, -2.0);
        const backRight = leftPost.clone();
        backRight.position.set(1.35, 0.55, -2.0);

        const topBeam = new THREE_MOD.Mesh(new THREE_MOD.BoxGeometry(2.95, 0.12, 0.12), teakMat);
        topBeam.position.set(0, 1.48, -0.8);

        const frontClothBeam = new THREE_MOD.Mesh(
          new THREE_MOD.CylinderGeometry(0.12, 0.12, 2.9, 20),
          teakMat
        );
        frontClothBeam.rotation.z = Math.PI / 2;
        frontClothBeam.position.set(0, 0.12, 0.35);

        loomGroup.add(leftPost, rightPost, backLeft, backRight, topBeam, frontClothBeam);

        // Beating Reed Comb Frame
        reedMesh = new THREE_MOD.Mesh(new THREE_MOD.BoxGeometry(2.45, 0.28, 0.06), teakMat);
        reedMesh.position.set(0, 0.38, -0.18);
        loomGroup.add(reedMesh);

        // Dense fine individual warp strands running into depth (4 instanced draw calls instead of 105 meshes)
        const warpGroup = new THREE_MOD.Group();
        const warpColors = [0x9e3438, 0xb8862f, 0xd9c298, 0x743c22];
        const warpGeo = new THREE_MOD.CylinderGeometry(0.0021, 0.0021, 2.6, 4);
        const warpMats = warpColors.map((c) => new THREE_MOD.MeshBasicMaterial({ color: c }));
        const perBucket: number[][] = warpColors.map(() => []);
        for (let w = -52; w <= 52; w++) {
          perBucket[Math.abs(w) % warpMats.length]!.push(w);
        }
        const dummy = new THREE_MOD.Object3D();
        dummy.rotation.x = Math.PI / 2;
        const instancedWarps: THREE.InstancedMesh[] = [];
        for (let b = 0; b < warpMats.length; b++) {
          const indices = perBucket[b]!;
          const inst = new THREE_MOD.InstancedMesh(warpGeo, warpMats[b]!, indices.length);
          for (let j = 0; j < indices.length; j++) {
            dummy.position.set((indices[j]! / 52) * 1.13, 0.24, -1.0);
            dummy.updateMatrix();
            inst.setMatrixAt(j, dummy.matrix);
          }
          inst.instanceMatrix.needsUpdate = true;
          warpGroup.add(inst);
          instancedWarps.push(inst);
        }
        loomGroup.add(warpGroup);

        // Wooden Boat Shuttle
        shuttleMesh = new THREE_MOD.Mesh(
          new THREE_MOD.BoxGeometry(0.38, 0.065, 0.11),
          new THREE_MOD.MeshStandardMaterial({ color: 0x8e5225, roughness: 0.48 })
        );
        shuttleMesh.position.set(-1.1, 0.26, -0.02);
        loomGroup.add(shuttleMesh);

        // Live Row-Memory Cloth CanvasTexture
        const cTex = new THREE_MOD.CanvasTexture(texCanvas);
        cTex.colorSpace = THREE_MOD.SRGBColorSpace;
        cTex.needsUpdate = true;
        clothThreeTexRef.current = cTex;

        const clothMat = new THREE_MOD.MeshStandardMaterial({
          map: cTex,
          roughness: 0.44,
          metalness: 0.14,
          transparent: true,
          alphaTest: 0.08,
          side: THREE_MOD.DoubleSide,
        });

        // Curved Hanging Woven Cloth draping over the front beam
        const clothGeo = new THREE_MOD.PlaneGeometry(2.26, 1.85, 28, 28);
        const pos = clothGeo.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i);
          const x = pos.getX(i);
          // Upper edge curves smoothly back onto loom table; lower edge hangs downward
          if (y > 0.45) {
            const backT = (y - 0.45) / 0.475;
            pos.setY(i, 0.22 + backT * 0.04);
            pos.setZ(i, 0.42 - backT * 0.65);
          } else {
            const hangT = (0.45 - y) / 1.375;
            pos.setY(i, 0.18 - hangT * 1.48);
            pos.setZ(i, 0.44 + Math.sin(x * 3.5) * 0.03 * hangT);
          }
        }
        clothGeo.computeVertexNormals();
        hangingClothMesh = new THREE_MOD.Mesh(clothGeo, clothMat);
        loomGroup.add(hangingClothMesh);

        // Floating Finished Saree Mesh (hidden until finished === true)
        const floatGeo = new THREE_MOD.PlaneGeometry(2.6, 1.85, 36, 26);
        floatingSareeMesh = new THREE_MOD.Mesh(floatGeo, clothMat);
        floatingSareeMesh.position.set(0, 0.15, 0.55);
        floatingSareeMesh.visible = false;
        scene.add(floatingSareeMesh);
      },
      drawFrame: (frame, ctx) => {
        if (!ctx || !scene || !camera || !loomGroup) return;
        const { renderer, rect } = ctx;
        const targetAspect = rect.width / Math.max(1, rect.height);
        if (Math.abs(camera.aspect - targetAspect) > 0.005) {
          camera.aspect = targetAspect;
          camera.updateProjectionMatrix();
        }

        const isDone = finishedRef.current;
        loomGroup.visible = !isDone;

        if (shuttleMesh && reedMesh && !isDone) {
          shuttleCurrentRef.current +=
            (shuttleTargetRef.current - shuttleCurrentRef.current) * Math.min(1, frame.dt * 12);
          shuttleMesh.position.x = shuttleCurrentRef.current * 1.28;
          reedBeatRef.current = Math.max(0, reedBeatRef.current - frame.dt * 3.5);
          reedMesh.position.z = -0.18 + Math.sin(reedBeatRef.current * Math.PI) * 0.14;
        }

        if (floatingSareeMesh) {
          floatingSareeMesh.visible = isDone;
          if (isDone && !frame.reducedMotion) {
            const pos = floatingSareeMesh.geometry.getAttribute("position") as THREE.BufferAttribute;
            for (let i = 0; i < pos.count; i++) {
              const x = pos.getX(i);
              const y = pos.getY(i);
              pos.setZ(i, Math.sin(x * 2.8 + frame.time * 1.6) * 0.12 + Math.cos(y * 3.1 + frame.time) * 0.05);
            }
            pos.needsUpdate = true;
            floatingSareeMesh.geometry.computeVertexNormals();
          }
        }

        renderer.setClearColor(0xffffff, 1);
        renderer.clear(true, true, true);
        renderer.render(scene, camera);
      },
      disposeScene: () => {
        clothThreeTexRef.current?.dispose();
        if (scene) {
          scene.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.geometry) mesh.geometry.dispose();
            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : mesh.material
                ? [mesh.material]
                : [];
            for (const mat of mats) {
              const stdMat = mat as THREE.MeshStandardMaterial;
              stdMat.map?.dispose();
              mat.dispose();
            }
          });
        }
        scene = null;
      },
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  // Crossing loom center horizontally throws the shuttle organically
  const handleLoomPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (finished) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const side: "left" | "right" = nx < 0.45 ? "left" : nx > 0.55 ? "right" : lastCrossDirRef.current ?? "left";
    if (lastCrossDirRef.current && lastCrossDirRef.current !== side) {
      throwShuttle();
    }
    lastCrossDirRef.current = side;
  };

  // Pricing calculation via unified integer-paise module
  const chosenSilks = [borderSilk, bodySilk, palluSilk].filter(
    (s): s is LoomSilk => s !== null
  );
  const pricing = computeDiscount(
    chosenSilks.map((s) => s.pricePaise),
    BRAND.commerce.bundleDiscountPercent
  );
  const remaining = 3 - chosenSilks.length;

  const getBadgeOrder = (silkId: string): number | null => {
    if (borderSilk?.id === silkId) return 1;
    if (bodySilk?.id === silkId) return 2;
    if (palluSilk?.id === silkId) return 3;
    return null;
  };

  const handleAddThreeToBag = () => {
    if (!borderSilk || !bodySilk || !palluSilk) return;
    const weaveSignature = `${borderSilk.id}-${bodySilk.id}-${palluSilk.id}`;
    const selections = [
      { slot: "Border", silk: borderSilk },
      { slot: "Body", silk: bodySilk },
      { slot: "Pallu", silk: palluSilk },
    ] as const;
    addBundleToBag(
      selections.map(({ slot, silk }) => ({
        uid: `${silk.productId}-loom-${slot.toLowerCase()}`,
        productId: silk.productId,
        slug: silk.slug,
        name: silk.name,
        subtitle: `${slot} · 3-Silk Loom Group (10% off)`,
        sectionSource: "The Loom",
        image: "/media/sarees/saree-16.webp",
        unitPricePaise: silk.pricePaise,
        discountPercent: BRAND.commerce.bundleDiscountPercent,
        bundleGroupId: `loom-${weaveSignature}`,
        bundleLabel: "Three-Silk Loom Group",
        bundleRequiredCount: 3,
        customWeave: {
          borderName: borderSilk.name,
          bodyName: bodySilk.name,
          palluName: palluSilk.name,
        },
      })),
      `Added 3 silks to bag (${formatINR(pricing.finalPaise)} · 10% off)`
    );
    setAddedPulse(true);
    window.setTimeout(() => setAddedPulse(false), 1200);
  };

  const slotHint = !borderSilk
    ? "Pick a silk for the border"
    : !bodySilk
    ? "Now a silk for the body"
    : !palluSilk
    ? "Now a silk for the pallu"
    : "Your saree, fresh off the loom";

  return (
    <section
      ref={sectionRef}
      aria-label="The Loom — Your three silks"
      data-woven-rows={wovenCount}
      data-woven-history={wovenHistoryAttr}
      className="relative z-[2] flex w-full flex-col justify-center overflow-hidden px-4 py-6 md:px-[var(--gutter)] md:py-7"
      style={{
        height: "var(--section-h)",
        minHeight: 600,
        background: webglActive ? "transparent" : "#ffffff",
      }}
    >
      <div className="mx-auto grid w-full max-w-[1680px] flex-1 min-h-0 grid-cols-1 md:grid-cols-12 items-center gap-6">
        {/* Left Control Column (5 cols) */}
        <div className="md:col-span-5 flex flex-col justify-between gap-3 md:gap-4 max-w-md">
          <div>
            <span className="atelier-eyebrow">{BRAND.sectionCopy.loom.eyebrow}</span>
            <h2 className="atelier-heading mt-1.5">
              {BRAND.sectionCopy.loom.title}{" "}
              <span className="shine-word block">{BRAND.sectionCopy.loom.lead}</span>
            </h2>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#6f685f]">
              {BRAND.sectionCopy.loom.note}
            </p>
          </div>

          {/* 3 Selected Silk Rows: Border / Body / Pallu */}
          <div className="divide-y divide-[#15110d]/10 border-y border-[#15110d]/10">
            {[
              { label: "Border", silk: borderSilk, clear: () => { setBorderSilk(null); setFinished(false); } },
              { label: "Body", silk: bodySilk, clear: () => { setBodySilk(null); setFinished(false); } },
              { label: "Pallu", silk: palluSilk, clear: () => { setPalluSilk(null); setFinished(false); } },
            ].map((slot) => (
              <div key={slot.label} className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="h-7 w-7 shrink-0 rounded-full border border-[#b8862f]/70"
                    style={{
                      background: slot.silk
                        ? `linear-gradient(135deg, ${slot.silk.swatchHexA}, ${slot.silk.swatchHexB})`
                        : "#faf8f4",
                    }}
                  />
                  <span className="w-12 shrink-0 text-xs font-medium text-[#6f685f]">
                    {slot.label}
                  </span>
                  <span
                    data-testid={`loom-slot-${slot.label.toLowerCase()}`}
                    className="truncate text-sm font-bold text-[#15110d]"
                    style={{ color: slot.silk ? "#15110d" : "#a49b90", fontWeight: slot.silk ? 700 : 400 }}
                  >
                    {slot.silk ? slot.silk.name : "Waiting for a silk"}
                  </span>
                </div>
                {slot.silk && (
                  <button
                    type="button"
                    onClick={slot.clear}
                    aria-label={`Remove ${slot.silk.name} from ${slot.label}`}
                    className="px-2 py-1 text-xs text-[#6f685f] hover:text-[#8e1b2c] cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Active Prompt + 9 Swatches OR Finished Saree Actions */}
          {!finished ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#15110d]">{slotHint}</p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={throwShuttle}
                    data-testid="loom-throw-btn"
                    className="rounded-full border border-[#b8862f] px-3 py-1 text-[11px] font-semibold text-[#8e1b2c] hover:bg-[#faf8f4] cursor-pointer"
                  >
                    Throw shuttle ({throwCount})
                  </button>
                  {remaining === 0 && (
                    <button
                      type="button"
                      onClick={() => setFinished(true)}
                      data-testid="loom-finish-now-btn"
                      className="rounded-full bg-[#8e1b2c] px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Finish weave
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Choose silks for loom">
                {LOOM_SILKS.map((silk) => {
                  const badge = getBadgeOrder(silk.id);
                  return (
                    <button
                      key={silk.id}
                      type="button"
                      onClick={() => handleSelectSwatch(silk)}
                      aria-label={`Choose ${silk.name} (${formatINR(silk.pricePaise)})`}
                      data-testid={`loom-swatch-${silk.id}`}
                      className="relative h-10 w-10 rounded-full border-2 transition hover:scale-105 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#8e1b2c]"
                      style={{
                        borderColor: badge ? "#8e1b2c" : "rgba(21,17,13,0.18)",
                        background: `repeating-linear-gradient(45deg, ${silk.swatchHexA} 0px, ${silk.swatchHexA} 5px, ${silk.swatchHexB} 5px, ${silk.swatchHexB} 10px)`,
                        boxShadow: badge ? "0 0 0 2px #e2b65c" : "none",
                      }}
                    >
                      {badge && (
                        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#8e1b2c] text-[10px] font-bold text-white">
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1 pt-1">
                <div className="flex items-baseline gap-2.5">
                  <span data-testid="loom-price" className="text-2xl font-extrabold tracking-tight text-[#15110d]">
                    {remaining > 0 ? formatINR(pricing.subtotalPaise) : formatINR(pricing.finalPaise)}
                  </span>
                  {pricing.subtotalPaise > 0 && remaining === 2 && (
                    <span className="text-xs font-medium text-[#6f685f]">
                      2 more to unlock 3-silk estimate
                    </span>
                  )}
                  {pricing.subtotalPaise > 0 && remaining === 1 && (
                    <span data-testid="loom-conditional-estimate" className="text-xs font-medium text-[#8e1b2c]">
                      Est. {formatINR(pricing.finalPaise)} if 3rd silk eligible (conditional — select 3rd silk to unlock bag)
                    </span>
                  )}
                  {remaining === 0 && (
                    <>
                      <span className="text-xs text-[#6f685f] line-through">
                        {formatINR(pricing.subtotalPaise)}
                      </span>
                      <span className="text-xs text-[#6f685f]">Ready to lift</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div data-testid="loom-finished-panel" className="space-y-3">
              <p className="text-sm font-bold text-[#15110d]">Your saree, fresh off the loom</p>
              <div className="flex items-baseline gap-2.5">
                <span data-testid="loom-finished-price" className="text-3xl font-extrabold tracking-tight text-[#15110d]">
                  {formatINR(pricing.finalPaise)}
                </span>
                <span className="text-xs text-[#6f685f] line-through">
                  {formatINR(pricing.subtotalPaise)}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#6f685f]">
                Visual weave preview combining three separate showroom textiles. Selecting &ldquo;Add all three to bag&rdquo; adds 3 individual items as a discounted bundle; bespoke single-saree MTO manufacturing is currently disabled until mill specification fulfilment is configured.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleAddThreeToBag}
                  data-testid="loom-add-all-btn"
                  className="pill-btn pill-btn--kumkum"
                >
                  <span>{addedPulse ? "Added 3 silks" : "Add all three to bag"}</span>
                  <span className="pill-btn__circle">{addedPulse ? "✓" : "↗"}</span>
                </button>
                <button
                  type="button"
                  onClick={resetLoom}
                  data-testid="loom-reset-btn"
                  className="pill-btn pill-btn--paper"
                >
                  <span>Weave another</span>
                  <span className="pill-btn__circle">↗</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Interactive Wooden Loom / Floating Finished Saree (7 cols) */}
        <div
          ref={loomViewportRef}
          onPointerMove={handleLoomPointerMove}
          onClick={() => !finished && throwShuttle()}
          className="md:col-span-7 relative h-[40vh] md:h-[78%] w-full min-h-[280px] cursor-crosshair select-none"
        >
          {/* Clean Canvas2D Fallback when WebGL is disabled */}
          {!webglActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              {!finished ? (
                <div className="relative flex flex-col items-center">
                  {/* Wooden Frame Top */}
                  <div className="h-4 w-[320px] sm:w-[440px] rounded bg-[#6b3e1d] shadow" />
                  <div
                    className="h-14 w-[280px] sm:w-[390px] border-x-8 border-[#5a3216] opacity-75"
                    style={{
                      backgroundImage: `repeating-linear-gradient(90deg, ${(bodySilk ?? LOOM_SILKS[3]!).swatchHexA} 0 2px, transparent 2px 7px)`,
                    }}
                  />
                  {/* Wooden Shuttle */}
                  <div
                    className="h-3 w-16 rounded-full bg-[#8e5225] shadow transition-transform duration-300"
                    style={{ transform: `translateX(${shuttleSide * 130}px)` }}
                  />
                  {/* Front Beam */}
                  <div className="h-4 w-[320px] sm:w-[440px] rounded-full bg-[#7c4823] shadow-md" />
                  {/* Hanging Woven Cloth Remembering Rows */}
                  <canvas
                    ref={fallbackCanvasRef}
                    width={360}
                    height={260}
                    className="w-[260px] sm:w-[340px] h-[200px] sm:h-[240px] shadow-2xl rounded-b-sm"
                  />
                </div>
              ) : (
                <canvas
                  ref={fallbackCanvasRef}
                  width={420}
                  height={280}
                  className="w-[300px] sm:w-[420px] h-[220px] sm:h-[280px] shadow-2xl rounded-lg -rotate-2 animate-pulse"
                />
              )}
            </div>
          )}

          {/* Subtle progress badge */}
          <span className="pointer-events-none absolute right-2 bottom-2 rounded-full bg-[#faf8f4]/90 px-3 py-1 text-[11px] font-medium text-[#6f685f] border border-[#15110d]/10">
            {finished
              ? "3 silks woven"
              : `${wovenCount} rows woven · move across loom or tap to throw`}
          </span>
        </div>
      </div>
    </section>
  );
}

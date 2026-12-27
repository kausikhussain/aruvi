/**
 * Shared parametric cusped Indian temple ogee arch geometry helper.
 * Used in lockstep by both:
 *  1) Pixel-accurate SVG architectural frames (`buildArchFramePaths`) so border thicknesses
 *     and brass finials never stretch across narrow closed vs wide open arches, and
 *  2) The WebGL Six Moods fragment shader (`evalArchRoofT`) so silk curtains and backlit
 *     photography clip seamlessly inside the limestone inner bevel at 0.0px drift.
 */

export interface ArchFrameMetrics {
  readonly bezelPad: number;
  readonly outerInset: number;
  readonly apexY: number;
  readonly domeH: number;
}

/**
 * Computes consistent frame padding and crown height for any rendered arch box (w x h px).
 * Keeps vertical bezel walls constant thickness (~10.5px desktop, ~8.5px narrow previews)
 * and scales the dome height proportionally so closed and open finials form a unified arcade.
 */
export function getArchMetrics(width: number, height: number): ArchFrameMetrics {
  const safeW = Math.max(40, width);
  const safeH = Math.max(120, height);
  const apexY = safeW < 180 ? 22 : 26;
  const bezelPad = safeW < 180 ? 8.5 : 10.5;
  const outerInset = 1.5;
  const maxDome = Math.max(84, (safeH - apexY) * 0.42);
  const domeH = Math.min(maxDome, Math.max(88, safeW * 0.47));
  return { bezelPad, outerInset, apexY, domeH };
}

export interface ArchInnerParams {
  readonly outer: ArchFrameMetrics;
  readonly innerSidePad: number;
  readonly innerApexY: number;
  readonly innerDomeH: number;
  readonly bevelMidSidePad: number;
  readonly bevelMidApexY: number;
  readonly bevelMidDomeH: number;
}

/**
 * Derives exact coordinated outer, mid-groove, and inner opening arch parameters
 * for any (width, height) pixel container so SVG moulding and WebGL clip mask lock 1:1.
 */
export function getInnerArchParams(width: number, height: number): ArchInnerParams {
  const outer = getArchMetrics(width, height);
  const innerSidePad = outer.outerInset + outer.bezelPad;
  const innerApexY = outer.apexY + outer.bezelPad * 1.32;
  const innerDomeH = Math.max(60, outer.domeH - outer.bezelPad * 0.42);
  const midPad = outer.bezelPad * 0.48;
  return {
    outer,
    innerSidePad,
    innerApexY,
    innerDomeH,
    bevelMidSidePad: outer.outerInset + midPad,
    bevelMidApexY: outer.apexY + midPad * 1.32,
    bevelMidDomeH: Math.max(60, outer.domeH - midPad * 0.42),
  };
}

/**
 * Monotonic normalized profile t in [0..1] across half-width nx = |x - cx| / halfW in [0..1].
 * Forms a 5-lobed cusped temple arch:
 *  - [0.00..0.44]: concave pointed ogee crown rounding into Cusp 1
 *  - [0.44..0.77]: projecting scalloped shoulder lobe into Cusp 2
 *  - [0.77..1.00]: rounded capital arch meeting the vertical pillar tangentially
 *
 * NOTE: Keep mathematically identical to `evalArchRoofT` in `moodCurtainsScene.ts` GLSL!
 */
export function evalArchRoofT(nxRaw: number): number {
  const nx = Math.max(0, Math.min(1, nxRaw));
  if (nx < 0.44) {
    const u = nx / 0.44;
    const concave = Math.pow(u, 0.62);
    const roundDown = 1 - Math.sqrt(Math.max(0, 1 - u * u));
    return 0.40 * (0.58 * concave + 0.42 * roundDown);
  }
  if (nx < 0.77) {
    const u = (nx - 0.44) / 0.33;
    const lobe = 1 - Math.sqrt(Math.max(0, 1 - u * u));
    return 0.40 + 0.31 * (0.14 * u + 0.86 * lobe);
  }
  const u = (nx - 0.77) / 0.23;
  const cheek = 1 - Math.sqrt(Math.max(0, 1 - u * u));
  return 0.71 + 0.29 * cheek;
}

/**
 * Traces a single closed arch contour from apex down right crown -> right sill ->
 * left sill -> left crown back to apex in CSS pixel coordinates (0..width, 0..height).
 */
export function buildSingleArchPath(
  width: number,
  height: number,
  sidePad: number,
  topY: number,
  domeH: number,
  stepsPerSide = 44
): string {
  const cx = width * 0.5;
  const halfW = Math.max(8, width * 0.5 - sidePad);
  const bottomY = Math.max(topY + domeH + 8, height - 1);

  const pts: string[] = [];
  // Right half: center apex (cx, topY) -> right pillar Shoulder
  for (let i = 0; i <= stepsPerSide; i++) {
    const nx = i / stepsPerSide;
    const x = cx + nx * halfW;
    const y = topY + evalArchRoofT(nx) * domeH;
    pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  // Right vertical wall down to floor sill
  pts.push(`L ${(cx + halfW).toFixed(2)} ${bottomY.toFixed(2)}`);
  // Left vertical sill corner
  pts.push(`L ${(cx - halfW).toFixed(2)} ${bottomY.toFixed(2)}`);
  // Left half: left shoulder up back to center apex
  for (let i = stepsPerSide; i >= 1; i--) {
    const nx = i / stepsPerSide;
    const x = cx - nx * halfW;
    const y = topY + evalArchRoofT(nx) * domeH;
    pts.push(`L ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  pts.push("Z");
  return pts.join(" ");
}

/**
 * Traces an open arch-crown hairline stroke from left shoulder -> apex -> right shoulder
 * (without closing across the floor threshold, keeping bottom sill visually flush & open).
 */
export function buildArchRimStroke(
  width: number,
  height: number,
  sidePad: number,
  topY: number,
  domeH: number,
  stepsPerSide = 44
): string {
  const cx = width * 0.5;
  const halfW = Math.max(8, width * 0.5 - sidePad);
  const bottomY = Math.max(topY + domeH + 8, height - 1);
  const cmds: string[] = [`M ${(cx - halfW).toFixed(2)} ${bottomY.toFixed(2)}`];

  for (let i = stepsPerSide; i >= 0; i--) {
    const nx = i / stepsPerSide;
    const x = cx - nx * halfW;
    const y = topY + evalArchRoofT(nx) * domeH;
    cmds.push(`L ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  for (let i = 1; i <= stepsPerSide; i++) {
    const nx = i / stepsPerSide;
    const x = cx + nx * halfW;
    const y = topY + evalArchRoofT(nx) * domeH;
    cmds.push(`L ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  cmds.push(`L ${(cx + halfW).toFixed(2)} ${bottomY.toFixed(2)}`);
  return cmds.join(" ");
}

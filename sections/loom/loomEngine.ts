import { LOOM_SILKS } from "@/content/loom";
import type { LoomSilk } from "@/content/schemas";

export interface WovenRow {
  readonly border: LoomSilk;
  readonly body: LoomSilk;
  readonly pallu: LoomSilk;
  readonly rowIndex: number;
}

export const TOTAL_CLOTH_ROWS = 120;
export const INITIAL_WOVEN_ROWS = 68;

export function createInitialWovenRows(): WovenRow[] {
  return Array.from({ length: INITIAL_WOVEN_ROWS }, (_, i) => ({
    border: LOOM_SILKS[0]!,
    body: LOOM_SILKS[3]!,
    pallu: LOOM_SILKS[5]!,
    rowIndex: i,
  }));
}

export function advanceLoomWeaveRows(params: {
  rows: WovenRow[];
  wovenCount: number;
  border: LoomSilk;
  body: LoomSilk;
  pallu: LoomSilk;
  batchSize?: number;
}): { nextCount: number; rows: WovenRow[]; historyAttr: string } {
  const batch = params.batchSize ?? 6;
  const targetCount = Math.min(TOTAL_CLOTH_ROWS, params.wovenCount + batch);
  for (let i = params.wovenCount; i < targetCount; i++) {
    params.rows[i] = {
      border: params.border,
      body: params.body,
      pallu: params.pallu,
      rowIndex: i,
    };
  }
  return {
    nextCount: targetCount,
    rows: params.rows,
    historyAttr: summarizeWovenRows(params.rows.slice(0, targetCount)),
  };
}

export function summarizeWovenRows(rows: readonly WovenRow[]): string {
  if (rows.length === 0) return "";
  const runs: string[] = [];
  let prevKey = "";
  let count = 0;
  for (const row of rows) {
    const key = `${row.border.id}+${row.body.id}+${row.pallu.id}`;
    if (key === prevKey) {
      count++;
    } else {
      if (prevKey) runs.push(`${prevKey}:${count}`);
      prevKey = key;
      count = 1;
    }
  }
  if (prevKey) runs.push(`${prevKey}:${count}`);
  return runs.join("|");
}

function drawSilkMotifToCtx(
  ctx: CanvasRenderingContext2D,
  silk: LoomSilk,
  y: number,
  rowH: number,
  xStart: number,
  width: number,
  rowNum: number,
  isPallu: boolean
) {
  const { warpHex, weftHex, zariHex, borderHex, pattern } = silk.material;
  const colCount = 24;
  const cellW = width / colCount;

  for (let c = 0; c < colCount; c++) {
    const cx = xStart + c * cellW;
    if (pattern === "temple-checks") {
      const bandY = Math.floor(rowNum / 4);
      const isWarmAlt = (bandY + c) % 2 === 0;
      const isAccentStripe = bandY % 5 === 1 || c % 4 === 1;
      ctx.fillStyle = isAccentStripe ? borderHex : isWarmAlt ? warpHex : weftHex;
      ctx.fillRect(cx, y, cellW + 0.6, rowH + 0.6);
      if (rowNum % 4 === 0 || c % 4 === 0) {
        ctx.fillStyle = zariHex;
        ctx.fillRect(cx, y, c % 4 === 0 ? Math.max(1.5, cellW * 0.14) : cellW + 0.6, Math.max(1.2, rowH * 0.25));
      }
    } else if (pattern === "stripes-zari") {
      ctx.fillStyle = c % 2 === 0 ? warpHex : weftHex;
      ctx.fillRect(cx, y, cellW + 0.6, rowH + 0.6);
      if (rowNum % 4 === 0) {
        ctx.fillStyle = zariHex;
        ctx.fillRect(cx, y, cellW + 0.6, Math.max(1.2, rowH * 0.35));
      }
    } else {
      ctx.fillStyle = rowNum % 2 === 0 ? warpHex : weftHex;
      ctx.fillRect(cx, y, cellW + 0.6, rowH + 0.6);
      if (isPallu) {
        // Fine jacquard floral & gopuram lattice across pallu
        const d1 = (c + rowNum) % 4 === 0;
        const d2 = (c - rowNum + 24) % 4 === 0;
        if (d1 || d2) {
          ctx.fillStyle = zariHex;
          ctx.fillRect(cx + cellW * 0.15, y, cellW * 0.7, rowH * 0.85);
        }
        if (rowNum === 23 || rowNum === 24 || rowNum === 3) {
          ctx.fillStyle = "#f7df94";
          ctx.fillRect(cx, y, cellW + 0.6, rowH * 0.9);
        }
      } else if (rowNum % 10 === 0 && (c + Math.floor(rowNum / 10)) % 3 === 0) {
        ctx.fillStyle = zariHex;
        ctx.beginPath();
        ctx.arc(cx + cellW * 0.5, y + rowH * 0.5, Math.max(2.6, rowH * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export function paintRowMemoryToCanvas(
  canvas: HTMLCanvasElement,
  rows: readonly WovenRow[],
  wovenCount: number
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const rowH = h / TOTAL_CLOTH_ROWS;
  const borderW = Math.round(w * 0.135);

  const count = Math.min(rows.length, wovenCount);
  for (let i = 0; i < count; i++) {
    const row = rows[count - 1 - i]!;
    const y = i * rowH;

    // Border Silk Bands with Fine Crimson/Gold Selvedge Piping + Temple Zari Teeth
    ctx.fillStyle = row.border.material.borderHex;
    ctx.fillRect(0, y, borderW, rowH + 0.6);
    ctx.fillRect(w - borderW, y, borderW, rowH + 0.6);

    ctx.fillStyle = row.border.material.zariHex;
    ctx.fillRect(borderW * 0.18, y, borderW * 0.58, rowH * 0.85);
    ctx.fillRect(w - borderW * 0.76, y, borderW * 0.58, rowH * 0.85);

    if (row.rowIndex % 3 === 0) {
      ctx.fillStyle = row.border.material.warpHex;
      ctx.fillRect(borderW * 0.34, y, borderW * 0.22, rowH * 0.52);
      ctx.fillRect(w - borderW * 0.56, y, borderW * 0.22, rowH * 0.52);
    }

    // Temple triangle teeth touching the body weave inside edge
    const toothLen = (row.rowIndex % 4) * (w * 0.0045);
    if (toothLen > 0) {
      ctx.fillStyle = row.border.material.zariHex;
      ctx.fillRect(borderW, y, toothLen, rowH + 0.4);
      ctx.fillRect(w - borderW - toothLen, y, toothLen, rowH + 0.4);
    }

    const isPalluBand = row.rowIndex < 24;
    const activeCenterSilk = isPalluBand ? row.pallu : row.body;
    drawSilkMotifToCtx(
      ctx,
      activeCenterSilk,
      y,
      rowH,
      borderW,
      w - borderW * 2,
      row.rowIndex,
      isPalluBand
    );
  }

  if (count < TOTAL_CLOTH_ROWS) {
    const fringeY = count * rowH;
    const fringeH = Math.min(34, h - fringeY);
    ctx.fillStyle = "rgba(184, 134, 47, 0.76)";
    for (let fx = 8; fx < w - 8; fx += 9) {
      ctx.fillRect(fx, fringeY, 1.8, fringeH);
    }
  }
}

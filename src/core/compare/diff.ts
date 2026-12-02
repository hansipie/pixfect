/**
 * DIFF view: compares each source pixel with the color of the logical pixel that replaced it.
 * Unchanged pixels are drawn as a dimmed grayscale of the original; changed ones in red, more
 * intense as the difference grows. Pixels outside the grid are not compared.
 */
import { createOklabCache, deltaE } from '../color/oklab';
import { createImage, type RgbaImage } from '../image';
import type { PixelGrid } from '../types';

/** Pure highlight color for the biggest differences. */
export const DIFF_COLOR: readonly [number, number, number] = [255, 48, 96];
/** Same value as the default merge threshold: below it, two colors read as the same. */
export const DIFF_THRESHOLD = 0.04;
/** Difference (Oklab ΔE) at which the highlight reaches full intensity. */
const FULL_DIFF = 0.25;
/** Weakest highlight, so even a small visible change stands out from the gray background. */
const MIN_MIX = 0.45;
/** Opacity of the original under the diff (gray level = luminance × DIM + BASE). */
const DIM = 0.35;
const BASE = 24;

export interface DiffResult {
  image: RgbaImage;
  /** Share of compared (in-grid) pixels whose color changed, 0..1. */
  changedRatio: number;
}

/** Maps each source coordinate to its cell index, or -1 when outside the grid. */
function cellIndex(cuts: readonly number[], size: number): Int32Array {
  const map = new Int32Array(size).fill(-1);
  for (let c = 0; c + 1 < cuts.length; c++) {
    const from = Math.max(0, Math.round(cuts[c] ?? 0));
    const to = Math.min(size, Math.round(cuts[c + 1] ?? 0));
    for (let v = from; v < to; v++) map[v] = c;
  }
  return map;
}

export function diffImage(
  source: RgbaImage,
  result: RgbaImage,
  grid: Pick<PixelGrid, 'cutsX' | 'cutsY'>,
  threshold = DIFF_THRESHOLD,
): DiffResult {
  const { width: w, height: h } = source;
  const out = createImage(w, h);
  const colOf = cellIndex(grid.cutsX, w);
  const rowOf = cellIndex(grid.cutsY, h);
  const lab = createOklabCache();
  const s = source.data;
  const r = result.data;
  const o = out.data;
  let compared = 0;
  let changed = 0;

  for (let y = 0; y < h; y++) {
    const cy = rowOf[y] ?? -1;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const sOpaque = (s[i + 3] ?? 0) >= 128;
      const lum = sOpaque
        ? 0.2126 * (s[i] ?? 0) + 0.7152 * (s[i + 1] ?? 0) + 0.0722 * (s[i + 2] ?? 0)
        : 0;
      const gray = Math.round(BASE + lum * DIM);
      let mix = 0;
      const cx = colOf[x] ?? -1;
      if (cx >= 0 && cy >= 0 && cx < result.width && cy < result.height) {
        compared++;
        const j = (cy * result.width + cx) * 4;
        const rOpaque = (r[j + 3] ?? 0) >= 128;
        let d = 0;
        if (sOpaque !== rOpaque) d = 1;
        else if (sOpaque) {
          const sKey = ((s[i] ?? 0) << 16) | ((s[i + 1] ?? 0) << 8) | (s[i + 2] ?? 0);
          const rKey = ((r[j] ?? 0) << 16) | ((r[j + 1] ?? 0) << 8) | (r[j + 2] ?? 0);
          d = sKey === rKey ? 0 : deltaE(lab(sKey), lab(rKey));
        }
        if (d >= threshold) {
          changed++;
          mix = MIN_MIX + (1 - MIN_MIX) * Math.min(1, (d - threshold) / (FULL_DIFF - threshold));
        }
      }
      o[i] = Math.round(gray + (DIFF_COLOR[0] - gray) * mix);
      o[i + 1] = Math.round(gray + (DIFF_COLOR[1] - gray) * mix);
      o[i + 2] = Math.round(gray + (DIFF_COLOR[2] - gray) * mix);
      o[i + 3] = 255;
    }
  }
  return { image: out, changedRatio: compared === 0 ? 0 : changed / compared };
}

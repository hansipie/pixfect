/**
 * One color per logical pixel (FR-005, research.md R5): the dominant color of each cell's interior,
 * never an average, so no new blended shades appear.
 */
import { createOklabCache, deltaE } from '../color/oklab';
import { createImage, type RgbaImage } from '../image';
import type { PixelGrid } from '../types';

export interface ResampleOptions {
  edgeMargin: number;
}

const CLEAR_MODE = 0.3;
const TRANSPARENT = -1;
/** Colors are grouped in 4-level RGB buckets; a bucket's weight includes its 26 neighbors (≈ ΔE 0.02). */
const BUCKET_SHIFT = 2;

function interior(a: number, b: number, margin: number): [number, number] {
  const size = b - a;
  let m = Math.round(margin * size);
  if (size - 2 * m < 1) m = Math.max(0, Math.floor((size - 1) / 2));
  return [a + m, b - m];
}

function bucketOf(key: number): number {
  return (
    ((((key >> 16) & 255) >> BUCKET_SHIFT) << 12) |
    ((((key >> 8) & 255) >> BUCKET_SHIFT) << 6) |
    ((key & 255) >> BUCKET_SHIFT)
  );
}

/**
 * Dominant color of a cell: the densest color neighborhood wins and is represented by its most
 * frequent exact color. Without a clear winner, the color closest to the cell's mean is used.
 * Either way the result is a color that really occurs in the cell.
 */
function pickColor(
  counts: Map<number, number>,
  total: number,
  lab: ReturnType<typeof createOklabCache>,
): number {
  const transparent = counts.get(TRANSPARENT) ?? 0;
  if (transparent * 2 > total) return TRANSPARENT;
  const opaque = total - transparent;
  const buckets = new Map<number, number>();
  let only = TRANSPARENT;
  let distinct = 0;
  for (const [k, c] of counts) {
    if (k === TRANSPARENT) continue;
    only = k;
    distinct++;
    const b = bucketOf(k);
    buckets.set(b, (buckets.get(b) ?? 0) + c);
  }
  if (distinct === 1) return only;
  let bestBucket = -1;
  let bestW = -1;
  for (const b of buckets.keys()) {
    const br = b >> 12;
    const bg = (b >> 6) & 63;
    const bb = b & 63;
    let w = 0;
    for (let dr = -1; dr <= 1; dr++)
      for (let dg = -1; dg <= 1; dg++)
        for (let db = -1; db <= 1; db++) {
          const r = br + dr;
          const g = bg + dg;
          const bl = bb + db;
          if (r < 0 || g < 0 || bl < 0 || r > 63 || g > 63 || bl > 63) continue;
          w += buckets.get((r << 12) | (g << 6) | bl) ?? 0;
        }
    if (w > bestW || (w === bestW && b < bestBucket)) {
      bestW = w;
      bestBucket = b;
    }
  }
  if (bestW >= CLEAR_MODE * opaque) {
    let best = TRANSPARENT;
    let bestC = -1;
    for (const [k, c] of counts) {
      if (k === TRANSPARENT || bucketOf(k) !== bestBucket) continue;
      if (c > bestC || (c === bestC && k < best)) {
        best = k;
        bestC = c;
      }
    }
    return best;
  }
  let L = 0;
  let A = 0;
  let B = 0;
  for (const [k, c] of counts) {
    if (k === TRANSPARENT) continue;
    const v = lab(k);
    L += v.L * c;
    A += v.a * c;
    B += v.b * c;
  }
  const mean = { L: L / opaque, a: A / opaque, b: B / opaque };
  let closest = only;
  let bestD = Infinity;
  for (const k of counts.keys()) {
    if (k === TRANSPARENT) continue;
    const dist = deltaE(lab(k), mean);
    if (dist < bestD || (dist === bestD && k < closest)) {
      closest = k;
      bestD = dist;
    }
  }
  return closest;
}

export function resample(img: RgbaImage, grid: PixelGrid, opts: ResampleOptions): RgbaImage {
  const { cutsX, cutsY } = grid;
  const lw = cutsX.length - 1;
  const lh = cutsY.length - 1;
  const out = createImage(lw, lh);
  const lab = createOklabCache();
  const d = img.data;
  const counts = new Map<number, number>();
  for (let cy = 0; cy < lh; cy++) {
    const [y0, y1] = interior(cutsY[cy] ?? 0, cutsY[cy + 1] ?? 0, opts.edgeMargin);
    for (let cx = 0; cx < lw; cx++) {
      const [x0, x1] = interior(cutsX[cx] ?? 0, cutsX[cx + 1] ?? 0, opts.edgeMargin);
      counts.clear();
      let total = 0;
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const i = (y * img.width + x) * 4;
          const key =
            (d[i + 3] ?? 0) < 128
              ? TRANSPARENT
              : ((d[i] ?? 0) << 16) | ((d[i + 1] ?? 0) << 8) | (d[i + 2] ?? 0);
          counts.set(key, (counts.get(key) ?? 0) + 1);
          total++;
        }
      const key = total === 0 ? TRANSPARENT : pickColor(counts, total, lab);
      if (key !== TRANSPARENT)
        out.data.set([(key >> 16) & 255, (key >> 8) & 255, key & 255, 255], (cy * lw + cx) * 4);
    }
  }
  return out;
}

/** True when every cell is a single uniform color, i.e. the input is already clean pixel art. */
export function isCleanUpscale(img: RgbaImage, grid: PixelGrid): boolean {
  const d = new Uint32Array(img.data.buffer, img.data.byteOffset, img.width * img.height);
  const { cutsX, cutsY } = grid;
  for (let cy = 0; cy + 1 < cutsY.length; cy++)
    for (let cx = 0; cx + 1 < cutsX.length; cx++) {
      const x0 = cutsX[cx] ?? 0;
      const y0 = cutsY[cy] ?? 0;
      const ref = d[y0 * img.width + x0];
      for (let y = y0; y < (cutsY[cy + 1] ?? 0); y++)
        for (let x = x0; x < (cutsX[cx + 1] ?? 0); x++)
          if (d[y * img.width + x] !== ref) return false;
    }
  return true;
}

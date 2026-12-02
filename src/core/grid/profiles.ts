/**
 * Edge projection profiles: for every boundary between two adjacent columns (rows), the summed
 * color difference across the whole image. Block boundaries of AI "pixels" show up as peaks.
 */
import type { RgbaImage } from '../image';

/** Differences below this (sum of |ΔR|+|ΔG|+|ΔB|+|ΔA|) are treated as compression noise. */
export const NOISE_FLOOR = 20;

function diff(d: Uint8ClampedArray, i: number, j: number): number {
  const ai = d[i + 3] ?? 0;
  const aj = d[j + 3] ?? 0;
  if (ai < 128 && aj < 128) return 0;
  const v =
    Math.abs((d[i] ?? 0) - (d[j] ?? 0)) +
    Math.abs((d[i + 1] ?? 0) - (d[j + 1] ?? 0)) +
    Math.abs((d[i + 2] ?? 0) - (d[j + 2] ?? 0)) +
    Math.abs(ai - aj);
  return v > NOISE_FLOOR ? v - NOISE_FLOOR : 0;
}

/** profile[x] (1 ≤ x < width) = boundary strength between column x-1 and x; profile[0] = profile[width] = 0. */
export function columnProfile(img: RgbaImage): Float64Array {
  const { width: w, height: h, data } = img;
  const p = new Float64Array(w + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 1; x < w; x++) p[x] = (p[x] ?? 0) + diff(data, row + (x - 1) * 4, row + x * 4);
  }
  return p;
}

export function rowProfile(img: RgbaImage): Float64Array {
  const { width: w, height: h, data } = img;
  const p = new Float64Array(h + 1);
  for (let y = 1; y < h; y++) {
    const prev = (y - 1) * w * 4;
    const cur = y * w * 4;
    let sum = 0;
    for (let x = 0; x < w; x++) sum += diff(data, prev + x * 4, cur + x * 4);
    p[y] = sum;
  }
  return p;
}

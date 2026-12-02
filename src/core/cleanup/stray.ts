/**
 * Stray-pixel cleanup (FR-013, research.md R8): a pixel that differs from all its neighbors, is
 * surrounded by one color, and is only a slight shade of it is noise → replaced by that color.
 * High-contrast single pixels (eyes, highlights) and 1-px lines are kept.
 */
import { createOklabCache, deltaE } from '../color/oklab';
import { createImage, type RgbaImage } from '../image';

const MAX_SHADE_DELTA = 0.12;
const SURROUND_RATIO = 0.75;
const TRANSPARENT = -1;

function keyAt(d: Uint8ClampedArray, i: number): number {
  return (d[i * 4 + 3] ?? 0) < 128
    ? TRANSPARENT
    : ((d[i * 4] ?? 0) << 16) | ((d[i * 4 + 1] ?? 0) << 8) | (d[i * 4 + 2] ?? 0);
}

export function removeStrayPixels(img: RgbaImage): { img: RgbaImage; removed: number } {
  const { width: w, height: h } = img;
  const src = img.data;
  const out = createImage(w, h, new Uint8ClampedArray(src));
  const lab = createOklabCache();
  const counts = new Map<number, number>();
  let removed = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const self = keyAt(src, y * w + x);
      if (self === TRANSPARENT) continue;
      counts.clear();
      let neighbors = 0;
      let sameFound = false;
      for (let dy = -1; dy <= 1 && !sameFound; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const k = keyAt(src, yy * w + xx);
          if (k === self) {
            sameFound = true;
            break;
          }
          neighbors++;
          counts.set(k, (counts.get(k) ?? 0) + 1);
        }
      if (sameFound || neighbors < 3) continue;
      let major = TRANSPARENT;
      let majorN = 0;
      for (const [k, n] of counts)
        if (n > majorN || (n === majorN && k < major)) [major, majorN] = [k, n];
      if (major === TRANSPARENT || majorN < SURROUND_RATIO * neighbors) continue;
      if (deltaE(lab(self), lab(major)) >= MAX_SHADE_DELTA) continue;
      out.data.set([(major >> 16) & 255, (major >> 8) & 255, major & 255, 255], (y * w + x) * 4);
      removed++;
    }
  return { img: out, removed };
}

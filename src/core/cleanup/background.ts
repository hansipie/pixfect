/**
 * Background removal (FR-011, research.md R7).
 * auto: the most common border color is flood-filled from the borders, so enclosed areas that
 *       share it are kept. pick: every pixel close to the picked color becomes transparent.
 * Output alpha is binary (FR-012).
 */
import { createOklabCache, deltaE } from '../color/oklab';
import { colorToKey, type Color } from '../color/types';
import type { RgbaImage } from '../image';
import { binarizeAlpha } from './alpha';

export type BackgroundRemoval = 'auto' | { pick: Color };

function keyAt(d: Uint8ClampedArray, i: number): number {
  return ((d[i * 4] ?? 0) << 16) | ((d[i * 4 + 1] ?? 0) << 8) | (d[i * 4 + 2] ?? 0);
}

function borderColor(img: RgbaImage): number | null {
  const { width: w, height: h, data } = img;
  const counts = new Map<number, number>();
  const visit = (x: number, y: number) => {
    const i = y * w + x;
    if ((data[i * 4 + 3] ?? 0) === 0) return;
    const k = keyAt(data, i);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  };
  for (let x = 0; x < w; x++) {
    visit(x, 0);
    if (h > 1) visit(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    visit(0, y);
    if (w > 1) visit(w - 1, y);
  }
  let best: number | null = null;
  let bestN = 0;
  for (const [k, n] of counts)
    if (n > bestN || (n === bestN && best !== null && k < best)) [best, bestN] = [k, n];
  return best;
}

export function removeBackground(
  input: RgbaImage,
  mode: BackgroundRemoval,
  tolerance: number,
): RgbaImage {
  const img = binarizeAlpha(input);
  const { width: w, height: h, data } = img;
  const lab = createOklabCache();
  const target = mode === 'auto' ? borderColor(img) : colorToKey(mode.pick);
  if (target === null) return img;
  const tLab = lab(target);
  const matches = (i: number) =>
    (data[i * 4 + 3] ?? 0) === 255 && deltaE(lab(keyAt(data, i)), tLab) <= tolerance;
  const clear = (i: number) => data.fill(0, i * 4, i * 4 + 4);

  if (mode !== 'auto') {
    for (let i = 0; i < w * h; i++) if (matches(i)) clear(i);
    return img;
  }
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (i: number) => {
    if (!seen[i] && matches(i)) {
      seen[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (stack.length) {
    const i = stack.pop() ?? 0;
    clear(i);
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w);
    if (y < h - 1) push(i + w);
  }
  return img;
}

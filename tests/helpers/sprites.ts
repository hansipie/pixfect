/** Procedural, self-authored "sprite-like" pixel art used as clean references (no third-party assets). */
import { createImage, type RgbaImage } from '../../src/core/image';
import { rgbToOklab, deltaE } from '../../src/core/color/oklab';
import { rng } from './images';

function separatedPalette(r: () => number, count: number, minDelta = 0.14): number[] {
  const out: number[] = [];
  let guard = 0;
  while (out.length < count && guard++ < 10_000) {
    const c = Math.floor(r() * 0xffffff);
    const lab = rgbToOklab({ r: (c >> 16) & 255, g: (c >> 8) & 255, b: c & 255 });
    const ok = out.every(
      (o) =>
        deltaE(lab, rgbToOklab({ r: (o >> 16) & 255, g: (o >> 8) & 255, b: o & 255 })) >= minDelta,
    );
    if (ok) out.push(c);
  }
  return out;
}

/**
 * A symmetric "creature" sprite: background color, a mirrored blob body with an outline,
 * a few shading colors and single-pixel eyes.
 */
export function creatureSprite(size: number, seed: number, colors = 6): RgbaImage {
  const r = rng(seed);
  const pal = separatedPalette(r, Math.max(4, colors));
  const [bg = 0, outline = 0, ...body] = pal;
  const grid: number[][] = Array.from({ length: size }, () => Array<number>(size).fill(bg));
  const half = Math.ceil(size / 2);
  const mask: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < half; x++) {
      const cx = (x - half) / half;
      const cy = (y - size / 2) / (size / 2);
      const inside = cx * cx + cy * cy < 0.75 + (r() - 0.5) * 0.35;
      if (inside) {
        mask[y]![x] = true;
        mask[y]![size - 1 - x] = true;
      }
    }
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (!mask[y]![x]) continue;
      const edge = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => !mask[y + dy!]?.[x + dx!]);
      const shade =
        body[Math.min(body.length - 1, Math.floor((y / size) * body.length))] ?? outline;
      grid[y]![x] = edge ? outline : shade;
    }
  const eyeY = Math.floor(size * 0.4);
  const eyeX = Math.floor(size * 0.3);
  if (mask[eyeY]?.[eyeX]) {
    grid[eyeY]![eyeX] = outline;
    grid[eyeY]![size - 1 - eyeX] = outline;
  }
  const data = new Uint8ClampedArray(size * size * 4);
  grid.forEach((row, y) =>
    row.forEach((c, x) => {
      data.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], (y * size + x) * 4);
    }),
  );
  return createImage(size, size, data);
}

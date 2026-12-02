/** Automatic palette (FR-007/FR-008): exact colors when few, else merge near-duplicates, else k-means. */
import { createOklabCache } from '../color/oklab';
import { keyToColor } from '../color/types';
import type { RgbaImage } from '../image';
import type { Palette } from '../types';
import { kmeansReduce } from './kmeans';
import { mergeNearColors, type WeightedColor } from './merge';
import { sortPaletteColors } from './order';

export interface AutoPaletteOptions {
  maxColors: number;
  mergeThreshold: number;
  seed?: number;
}

export function countColors(images: RgbaImage[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const img of images) {
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if ((d[i + 3] ?? 0) < 128) continue;
      const key = ((d[i] ?? 0) << 16) | ((d[i + 1] ?? 0) << 8) | (d[i + 2] ?? 0);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return counts;
}

function byCountDesc(a: WeightedColor, b: WeightedColor): number {
  return b.count - a.count || a.key - b.key;
}

export function buildAutoPalette(images: RgbaImage[], opts: AutoPaletteOptions): Palette {
  const lab = createOklabCache();
  const colors: WeightedColor[] = [...countColors(images).entries()]
    .map(([key, count]) => ({ key, count, lab: lab(key) }))
    .sort(byCountDesc);
  let chosen = colors;
  if (colors.length > opts.maxColors) {
    chosen = mergeNearColors(colors, opts.mergeThreshold).sort(byCountDesc);
    if (chosen.length > opts.maxColors)
      chosen = kmeansReduce(chosen, opts.maxColors, opts.seed ?? 1).sort(byCountDesc);
  }
  // Colors are chosen by frequency, then shown in a readable order (neutrals, then hue ramps).
  const list =
    chosen.length > 0
      ? sortPaletteColors(chosen.map((c) => keyToColor(c.key)))
      : [{ r: 0, g: 0, b: 0 }];
  return {
    id: 'auto',
    name: 'AUTO',
    kind: 'auto',
    colors: list,
    maxColors: opts.maxColors,
    locked: false,
  };
}

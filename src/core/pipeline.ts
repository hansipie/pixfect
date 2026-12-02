/**
 * Processing orchestration with a per-image stage cache (contracts/core-api.md › process).
 * Stage order: grid → resample → alpha/background → palette → map → stray cleanup.
 * Changing a setting only re-runs the stages downstream of it.
 */
import { binarizeAlpha } from './cleanup/alpha';
import { removeBackground } from './cleanup/background';
import { removeStrayPixels } from './cleanup/stray';
import { detectGrid } from './grid/detectGrid';
import { manualGrid } from './grid/manualGrid';
import type { RgbaImage } from './image';
import { buildAutoPalette } from './palette/auto';
import { mapToPalette } from './palette/map';
import { isCleanUpscale, resample } from './resample/resample';
import { validateSettings, type ProcessingSettings } from './settings';
import type { Palette, PixelGrid, ResultImage } from './types';

export interface StageCache {
  source: RgbaImage | null;
  autoGrid: PixelGrid | null;
  gridKey: string;
  grid: PixelGrid | null;
  resampleKey: string;
  resampled: RgbaImage | null;
  clean: boolean;
  alphaKey: string;
  alpha: RgbaImage | null;
}

export interface ProcessOptions {
  cache?: StageCache;
  /** Palette to map to when settings.paletteMode is 'preset' or 'imported'. */
  palette?: Palette | null;
  sourceId?: string;
}

export function emptyCache(): StageCache {
  return {
    source: null,
    autoGrid: null,
    gridKey: '',
    grid: null,
    resampleKey: '',
    resampled: null,
    clean: false,
    alphaKey: '',
    alpha: null,
  };
}

/** Binary alpha plus optional background removal (FR-011/FR-012). */
export function applyBackground(img: RgbaImage, settings: ProcessingSettings): RgbaImage {
  return settings.background === 'off'
    ? binarizeAlpha(img)
    : removeBackground(img, settings.background, settings.backgroundTolerance);
}

export function countStats(img: RgbaImage): { colorCount: number; transparentCount: number } {
  const colors = new Set<number>();
  let transparentCount = 0;
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if ((d[i + 3] ?? 0) === 0) transparentCount++;
    else colors.add(((d[i] ?? 0) << 16) | ((d[i + 1] ?? 0) << 8) | (d[i + 2] ?? 0));
  }
  return { colorCount: colors.size, transparentCount };
}

export function process(
  src: RgbaImage,
  settings: ProcessingSettings,
  opts: ProcessOptions = {},
): { result: ResultImage; cache: StageCache } {
  validateSettings(settings);
  const prev =
    opts.cache && opts.cache.source === src ? opts.cache : { ...emptyCache(), source: src };
  const cache: StageCache = { ...prev };

  const gridKey = JSON.stringify(settings.grid);
  if (cache.gridKey !== gridKey || !cache.grid) {
    if (settings.grid) {
      const g = settings.grid;
      cache.grid = manualGrid(
        g.cellWidth,
        g.cellHeight,
        g.offsetX,
        g.offsetY,
        src.width,
        src.height,
      );
    } else {
      cache.autoGrid = cache.autoGrid ?? detectGrid(src);
      cache.grid = cache.autoGrid;
    }
    cache.gridKey = gridKey;
    cache.resampleKey = '';
  }
  const grid = cache.grid;

  const resampleKey = `${gridKey}|${settings.edgeMargin}`;
  if (cache.resampleKey !== resampleKey || !cache.resampled) {
    cache.resampled = resample(src, grid, { edgeMargin: settings.edgeMargin });
    cache.clean = isCleanUpscale(src, grid);
    cache.resampleKey = resampleKey;
    cache.alphaKey = '';
  }

  const alphaKey = `${resampleKey}|${JSON.stringify(settings.background)}|${settings.backgroundTolerance}`;
  if (cache.alphaKey !== alphaKey || !cache.alpha) {
    cache.alpha = applyBackground(cache.resampled, settings);
    cache.alphaKey = alphaKey;
  }

  const palette =
    settings.paletteMode === 'auto' || !opts.palette
      ? buildAutoPalette([cache.alpha], {
          maxColors: settings.maxColors,
          mergeThreshold: settings.mergeThreshold,
          seed: 1,
        })
      : opts.palette;
  let pixels = mapToPalette(cache.alpha, palette);
  let strayRemoved = 0;
  // Clean input (every cell uniform) is already pixel-perfect: never alter it (SC-004).
  if (settings.removeStrayPixels && !cache.clean) {
    const r = removeStrayPixels(pixels);
    pixels = r.img;
    strayRemoved = r.removed;
  }
  return {
    result: {
      sourceId: opts.sourceId ?? '',
      grid,
      palette,
      pixels,
      stats: { ...countStats(pixels), strayRemoved },
    },
    cache,
  };
}

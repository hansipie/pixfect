/**
 * Image sets (User Story 3, FR-021): members share one cell size (offsets are detected per image)
 * and one palette, so frames or related assets come out consistent.
 */
import { removeStrayPixels } from './cleanup/stray';
import { PixfectError } from './errors';
import { nativeCuts } from './grid/cuts';
import { detectGrid } from './grid/detectGrid';
import { manualGrid } from './grid/manualGrid';
import type { RgbaImage } from './image';
import { buildAutoPalette } from './palette/auto';
import { mapToPalette } from './palette/map';
import { applyBackground, countStats } from './pipeline';
import { isCleanUpscale, resample } from './resample/resample';
import { validateSettings, type ProcessingSettings } from './settings';
import type { Palette, PixelGrid, ResultImage } from './types';

export interface SetMember {
  id: string;
  image: RgbaImage;
}

export interface SetOptions {
  /** Palette to use when settings.paletteMode is 'preset' or 'imported'. */
  palette?: Palette | null;
  /** Automatic detections per member id, reused across calls. */
  gridCache?: Map<string, PixelGrid>;
}

export interface SetResult {
  palette: Palette;
  results: ResultImage[];
}

const CONFIDENT = 0.5;

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] ?? 1) : ((s[mid - 1] ?? 1) + (s[mid] ?? 1)) / 2;
}

function nativeGrid(img: RgbaImage): PixelGrid {
  return {
    cellWidth: 1,
    cellHeight: 1,
    offsetX: 0,
    offsetY: 0,
    cutsX: nativeCuts(img.width),
    cutsY: nativeCuts(img.height),
    confidence: 0.8,
    source: 'auto',
    logicalWidth: img.width,
    logicalHeight: img.height,
  };
}

function sharedGrids(
  members: SetMember[],
  settings: ProcessingSettings,
  cache: Map<string, PixelGrid>,
): PixelGrid[] {
  if (settings.grid) {
    const g = settings.grid;
    return members.map((m) =>
      manualGrid(g.cellWidth, g.cellHeight, g.offsetX, g.offsetY, m.image.width, m.image.height),
    );
  }
  const autos = members.map((m) => {
    const cached = cache.get(m.id) ?? detectGrid(m.image);
    cache.set(m.id, cached);
    return cached;
  });
  const confident = autos.filter((g) => g.confidence >= CONFIDENT && g.cellWidth > 1);
  const pool = confident.length > 0 ? confident : autos;
  const cw = Number(median(pool.map((g) => g.cellWidth)).toFixed(3));
  const ch = Number(median(pool.map((g) => g.cellHeight)).toFixed(3));
  if (cw <= 1 || ch <= 1) return members.map((m) => nativeGrid(m.image));
  return members.map((m, i) => {
    const auto = autos[i];
    if (auto && auto.cellWidth === cw && auto.cellHeight === ch) return auto;
    return detectGrid(m.image, { fixedCellWidth: cw, fixedCellHeight: ch });
  });
}

export function processSet(
  members: SetMember[],
  settings: ProcessingSettings,
  opts: SetOptions = {},
): SetResult {
  validateSettings(settings);
  if (members.length < 2)
    throw new PixfectError('invalid-parameter', 'A SET NEEDS AT LEAST 2 IMAGES');
  const grids = sharedGrids(members, settings, opts.gridCache ?? new Map());
  const prepared = members.map((m, i) => {
    const grid = grids[i] as PixelGrid;
    const resampled = resample(m.image, grid, { edgeMargin: settings.edgeMargin });
    return {
      member: m,
      grid,
      clean: isCleanUpscale(m.image, grid),
      alpha: applyBackground(resampled, settings),
    };
  });
  const palette =
    settings.paletteMode === 'auto' || !opts.palette
      ? buildAutoPalette(
          prepared.map((p) => p.alpha),
          { maxColors: settings.maxColors, mergeThreshold: settings.mergeThreshold, seed: 1 },
        )
      : opts.palette;
  const results = prepared.map(({ member, grid, clean, alpha }): ResultImage => {
    let pixels = mapToPalette(alpha, palette);
    let strayRemoved = 0;
    if (settings.removeStrayPixels && !clean) {
      const r = removeStrayPixels(pixels);
      pixels = r.img;
      strayRemoved = r.removed;
    }
    return {
      sourceId: member.id,
      grid,
      palette,
      pixels,
      stats: { ...countStats(pixels), strayRemoved },
    };
  });
  return { palette, results };
}

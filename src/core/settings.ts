/** ProcessingSettings defaults and validation (data-model.md › ProcessingSettings). */
import { PixfectError } from './errors';
import { isValidColor, type Color } from './color/types';

export interface GridOverride {
  cellWidth: number;
  cellHeight: number;
  offsetX: number;
  offsetY: number;
}

export type BackgroundMode = 'off' | 'auto' | { pick: Color };
export type PaletteMode = 'auto' | 'preset' | 'imported';

export interface ProcessingSettings {
  grid: GridOverride | null;
  paletteMode: PaletteMode;
  paletteRef: string;
  maxColors: number;
  mergeThreshold: number;
  edgeMargin: number;
  background: BackgroundMode;
  backgroundTolerance: number;
  removeStrayPixels: boolean;
  exportScale: number;
}

export const MIN_CELL = 1;
export const MAX_CELL = 64;

export const DEFAULT_SETTINGS: Readonly<ProcessingSettings> = Object.freeze({
  grid: null,
  paletteMode: 'auto',
  paletteRef: 'auto',
  maxColors: 32,
  mergeThreshold: 0.04,
  edgeMargin: 0.2,
  background: 'off',
  backgroundTolerance: 0.05,
  removeStrayPixels: true,
  exportScale: 1,
});

export function resetSettings(): ProcessingSettings {
  return { ...DEFAULT_SETTINGS };
}

function fail(message: string): never {
  throw new PixfectError('invalid-parameter', message);
}

function inRange(v: number, min: number, max: number): boolean {
  return Number.isFinite(v) && v >= min && v <= max;
}

export function validateGridOverride(g: GridOverride): void {
  if (!inRange(g.cellWidth, MIN_CELL, MAX_CELL) || !inRange(g.cellHeight, MIN_CELL, MAX_CELL)) {
    fail('CELL SIZE MUST BE 1-64');
  }
  if (
    !(g.offsetX >= 0 && g.offsetX < g.cellWidth) ||
    !(g.offsetY >= 0 && g.offsetY < g.cellHeight)
  ) {
    fail('OFFSET MUST BE SMALLER THAN THE CELL');
  }
}

export function validateSettings(s: ProcessingSettings): void {
  if (s.grid) validateGridOverride(s.grid);
  if (!['auto', 'preset', 'imported'].includes(s.paletteMode)) fail('UNKNOWN PALETTE MODE');
  if (typeof s.paletteRef !== 'string' || s.paletteRef.length === 0) fail('PALETTE IS MISSING');
  if (!Number.isInteger(s.maxColors) || s.maxColors < 2 || s.maxColors > 256)
    fail('COLORS MUST BE 2-256');
  if (!inRange(s.mergeThreshold, 0, 0.2)) fail('MERGE THRESHOLD MUST BE 0-0.2');
  if (!inRange(s.edgeMargin, 0, 0.45)) fail('EDGE MARGIN MUST BE 0-0.45');
  if (typeof s.background === 'object') {
    if (!isValidColor(s.background.pick)) fail('INVALID BACKGROUND COLOR');
  } else if (s.background !== 'off' && s.background !== 'auto') {
    fail('UNKNOWN BACKGROUND MODE');
  }
  if (!inRange(s.backgroundTolerance, 0, 1)) fail('BACKGROUND TOLERANCE MUST BE 0-1');
  if (!Number.isInteger(s.exportScale) || s.exportScale < 1 || s.exportScale > 32)
    fail('EXPORT SCALE MUST BE 1-32');
}

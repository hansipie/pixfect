/** Domain entity types (data-model.md). Logic lives in the stage modules. */
import type { Color } from './color/types';
import type { RgbaImage } from './image';
import type { ProcessingSettings } from './settings';
import type { SniffedFormat } from './input/sniff';

/** Why automatic detection is (not) confident; see GridDiagnostics. */
export type GridReason =
  | 'weak-contrast'
  | 'weak-coverage'
  | 'photo-like'
  | 'no-grid-found'
  | 'no-grid-too-many-colors'
  | 'cells-not-uniform';

/** Measurements recorded by detectGrid to explain its confidence. Informational only. */
export interface GridDiagnostics {
  reasons: GridReason[];
  /** Distinct opaque colors, counting stops at 4096. */
  colorCount?: number;
  /** Boundary contrast of the kept grid, 0..1 (low: cell edges are not distinct). */
  contrastX?: number;
  contrastY?: number;
  /** Share of color changes landing on the cuts, 0..1 (low: cuts do not match the content). */
  coverageX?: number;
  coverageY?: number;
  /** Share of pixels not matching the majority color of their cell, 0..1. */
  offModeFraction?: number;
  /** True when no grid was kept and the 1x1 native grid was used instead. */
  nativeFallback?: boolean;
}

export interface PixelGrid {
  cellWidth: number;
  cellHeight: number;
  offsetX: number;
  offsetY: number;
  /** Strictly increasing source-pixel cut positions; cells lie between consecutive cuts. */
  cutsX: number[];
  cutsY: number[];
  confidence: number;
  source: 'auto' | 'manual';
  logicalWidth: number;
  logicalHeight: number;
  /** Set by automatic detection only. */
  diagnostics?: GridDiagnostics;
}

export type PaletteKind = 'auto' | 'preset' | 'imported';

export interface Palette {
  id: string;
  name: string;
  kind: PaletteKind;
  colors: Color[];
  maxColors: number;
  locked: boolean;
  /**
   * Colors that pixels are matched against when they differ from `colors` (same length): set when
   * a user edits a swatch, so pixels of the old color take the new one instead of a neighbor.
   */
  matchColors?: Color[];
}

export interface SourceImage {
  id: string;
  fileName: string;
  format: Extract<SniffedFormat, 'png' | 'jpeg' | 'webp'>;
  byteSize: number;
  pixels: RgbaImage;
}

export interface ResultStats {
  colorCount: number;
  transparentCount: number;
  strayRemoved: number;
}

export interface ResultImage {
  sourceId: string;
  grid: PixelGrid;
  palette: Palette;
  pixels: RgbaImage;
  stats: ResultStats;
}

export interface ImageSet {
  id: string;
  members: SourceImage[];
  sharedSettings: ProcessingSettings;
  sharedPalette: Palette;
  results: Map<string, ResultImage>;
}

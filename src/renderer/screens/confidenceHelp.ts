/** Plain-language explanation of a low grid-confidence verdict (from PixelGrid.diagnostics). */
import { filledHearts } from '../components/Hearts';
import type { GridReason, PixelGrid } from '../../core/types';

export interface ConfidenceHelp {
  title: string;
  message: string;
  details: string[];
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const num = (v: number | undefined) => (v === undefined ? '--' : v.toFixed(2));

function reasonText(reason: GridReason, g: PixelGrid): string {
  const d = g.diagnostics;
  switch (reason) {
    case 'weak-contrast':
      return `CELL EDGES ARE NOT DISTINCT: CONTRAST ${num(d?.contrastX)} (X) / ${num(d?.contrastY)} (Y), 0.45 NEEDED.`;
    case 'weak-coverage':
      return `CUTS DO NOT MATCH COLOR CHANGES: COVERAGE ${num(d?.coverageX)} (X) / ${num(d?.coverageY)} (Y), 0.45 NEEDED.`;
    case 'photo-like':
      return 'NEIGHBOURING CELLS DIFFER ONLY SLIGHTLY: LOOKS LIKE A PHOTO OR JPEG BLOCKS, NOT PIXEL ART.';
    case 'no-grid-found':
      return 'NO REPEATING GRID FOUND ON BOTH AXES: 1X1 GRID USED.';
    case 'no-grid-too-many-colors': {
      const n = d?.colorCount;
      const count = n === undefined ? 'MORE THAN 256' : n >= 4096 ? '4096+' : String(n);
      return `${count} COLORS (OVER 256): TOO NOISY TO TRUST THE 1X1 GRID. IF THIS IS NATIVE PIXEL ART, 1X1 IS PROBABLY RIGHT.`;
    }
    case 'cells-not-uniform':
      return `${pct(d?.offModeFraction ?? 0)} OF PIXELS DIFFER FROM THEIR CELL COLOR (3% MAX): THE DETECTED GRID WAS REJECTED.`;
  }
}

const HINTS: Record<GridReason, string> = {
  'weak-contrast': 'ADJUST THE GRID MANUALLY (CELL SIZE AND OFFSET).',
  'weak-coverage': 'ADJUST THE GRID MANUALLY (CELL SIZE AND OFFSET).',
  'photo-like': 'REDUCE COLORS, OR SET A GRID MANUALLY IF IT IS REALLY PIXEL ART.',
  'no-grid-found': 'SET THE CELL SIZE MANUALLY.',
  'no-grid-too-many-colors': 'REDUCE COLORS, OR KEEP 1X1 IF THE IMAGE IS ALREADY PIXEL ART.',
  'cells-not-uniform': 'SET THE CELL SIZE MANUALLY, OR REDUCE COLORS FIRST.',
};

export function confidenceHelp(grid: PixelGrid): ConfidenceHelp {
  const reasons = grid.diagnostics?.reasons ?? [];
  const details = reasons.map((r) => reasonText(r, grid));
  if (details.length === 0) details.push('NO DETAILS AVAILABLE FOR THIS GRID.');
  const hints = [...new Set(reasons.map((r) => HINTS[r]))];
  if (hints.length === 0) hints.push('ADJUST THE GRID MANUALLY (CELL SIZE AND OFFSET).');
  details.push(...hints.map((h) => `TRY: ${h}`));
  return {
    title: 'LOW CONFIDENCE',
    message: `GRID CONFIDENCE ${filledHearts(grid.confidence)}/5 (${pct(grid.confidence)}). WHY:`,
    details,
  };
}

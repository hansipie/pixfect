/**
 * Decides whether an image is already pixel-perfect or should be repaired with Pixfect.
 * Pixel-perfect: every logical pixel is one uniform color, all have the same size, alpha is binary.
 */
import { binarizeAlpha } from './cleanup/alpha';
import { detectGrid } from './grid/detectGrid';
import type { RgbaImage } from './image';
import { isCleanUpscale } from './resample/resample';

/** 'uncertain': no reliable pixel grid (photo, illustration, or pixel art too damaged to tell). */
export type AuditStatus = 'ok' | 'repair' | 'uncertain';
export type AuditIssue = 'mixed-cells' | 'uneven-cells' | 'semi-transparent';

export interface ImageAudit {
  status: AuditStatus;
  issues: AuditIssue[];
}

/** Same limit as the LOW CONFIDENCE hint of the app (2 hearts out of 5 or fewer). */
const MIN_CONFIDENCE = 0.5;

/** Border cells are ignored: a cropped image legitimately starts or ends inside a cell. */
function hasEvenCells(cuts: number[]): boolean {
  const inner = cuts.slice(1, -1);
  const sizes = inner.slice(1).map((cut, i) => cut - (inner[i] ?? 0));
  return new Set(sizes).size <= 1;
}

function hasSemiTransparency(img: RgbaImage): boolean {
  for (let i = 3; i < img.data.length; i += 4) {
    const alpha = img.data[i] ?? 0;
    if (alpha > 0 && alpha < 255) return true;
  }
  return false;
}

export function auditImage(img: RgbaImage): ImageAudit {
  const grid = detectGrid(img);
  // Binary alpha first, so hidden colors under transparent pixels do not count as mixed cells.
  const uniform = isCleanUpscale(binarizeAlpha(img), grid);
  // Uniform cells prove the grid right, except for 1x1 cells, which are always uniform.
  const proven = uniform && !grid.diagnostics?.nativeFallback;
  if (grid.confidence < MIN_CONFIDENCE && !proven) return { status: 'uncertain', issues: [] };

  const issues: AuditIssue[] = [];
  if (!uniform) issues.push('mixed-cells');
  if (!hasEvenCells(grid.cutsX) || !hasEvenCells(grid.cutsY)) issues.push('uneven-cells');
  if (hasSemiTransparency(img)) issues.push('semi-transparent');
  return { status: issues.length > 0 ? 'repair' : 'ok', issues };
}

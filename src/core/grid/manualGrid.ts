/** Builds a PixelGrid from user-provided cell size and offset (FR-006). */
import type { PixelGrid } from '../types';
import { validateGridOverride } from '../settings';
import { buildCuts } from './cuts';

export function manualGrid(
  cellWidth: number,
  cellHeight: number,
  offsetX: number,
  offsetY: number,
  imageWidth: number,
  imageHeight: number,
): PixelGrid {
  validateGridOverride({ cellWidth, cellHeight, offsetX, offsetY });
  const cutsX = buildCuts(cellWidth, offsetX, imageWidth);
  const cutsY = buildCuts(cellHeight, offsetY, imageHeight);
  return {
    cellWidth,
    cellHeight,
    offsetX,
    offsetY,
    cutsX,
    cutsY,
    confidence: 1,
    source: 'manual',
    logicalWidth: cutsX.length - 1,
    logicalHeight: cutsY.length - 1,
  };
}

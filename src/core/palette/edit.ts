/** Palette edits never mutate a palette: they return an unlocked copy (Palette.locked rule). */
import { PixfectError } from '../errors';
import { isValidColor, type Color } from '../color/types';
import type { Palette } from '../types';

export function editPaletteColor(p: Palette, index: number, color: Color): Palette {
  if (!Number.isInteger(index) || index < 0 || index >= p.colors.length) {
    throw new PixfectError('invalid-parameter', 'NO SUCH PALETTE COLOR');
  }
  if (!isValidColor(color)) throw new PixfectError('invalid-parameter', 'INVALID COLOR');
  const colors = p.colors.slice();
  colors[index] = { r: color.r, g: color.g, b: color.b };
  return {
    id: 'imported:edited',
    name: 'EDITED',
    kind: 'imported',
    colors,
    maxColors: colors.length,
    locked: false,
    // Keep matching against the original colors so pixels follow the swatch they belonged to.
    matchColors: (p.matchColors ?? p.colors).slice(),
  };
}

/** Typed loader for the bundled preset palettes (FR-009). */
import { PixfectError } from '../errors';
import { keyToColor } from '../color/types';
import type { Palette } from '../types';
import { PRESETS } from './presets/data';

export const PRESET_IDS: readonly string[] = PRESETS.map((p) => p.id);

export function presetName(id: string): string {
  return PRESETS.find((p) => p.id === id)?.name ?? id.toUpperCase();
}

export function getPreset(id: string): Palette {
  const data = PRESETS.find((p) => p.id === id || `preset:${p.id}` === id);
  if (!data) throw new PixfectError('invalid-palette', `UNKNOWN PALETTE ${id.toUpperCase()}`);
  const colors = data.hex.map((h) => keyToColor(parseInt(h, 16)));
  return {
    id: `preset:${data.id}`,
    name: data.name,
    kind: 'preset',
    colors,
    maxColors: colors.length,
    locked: true,
  };
}

/**
 * Display order for automatic palettes, like a hand-made pixel-art palette: neutrals first
 * (black → white), then hues around the wheel (red → yellow → green → blue → purple → pink),
 * each hue as a dark → light ramp. Computed in Oklab so "hue" and "lightness" match perception.
 */
import { rgbToOklab } from '../color/oklab';
import { colorToKey, type Color } from '../color/types';

/** Below this Oklab chroma a color reads as gray. */
const NEUTRAL_CHROMA = 0.03;
/** Width of one hue family, in degrees. */
const HUE_BIN = 30;
/** Rotates the wheel so the first family starts just before pure red (Oklab hue ≈ 29°). */
const HUE_START = 15;

interface Ranked {
  color: Color;
  group: number;
  lightness: number;
  key: number;
}

function rank(color: Color): Ranked {
  const { L, a, b } = rgbToOklab(color);
  const chroma = Math.hypot(a, b);
  let group = -1; // neutrals
  if (chroma >= NEUTRAL_CHROMA) {
    const hue = ((((Math.atan2(b, a) * 180) / Math.PI) % 360) + 360) % 360;
    group = Math.floor(((((hue - HUE_START) % 360) + 360) % 360) / HUE_BIN);
  }
  return { color, group, lightness: L, key: colorToKey(color) };
}

/** Returns a new array; the input is left untouched. */
export function sortPaletteColors(colors: readonly Color[]): Color[] {
  return colors
    .map(rank)
    .sort((x, y) => x.group - y.group || x.lightness - y.lightness || x.key - y.key)
    .map((r) => r.color);
}

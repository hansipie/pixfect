/** sRGB color with 0-255 integer channels (Color in data-model.md). */
export interface Color {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface Oklab {
  readonly L: number;
  readonly a: number;
  readonly b: number;
}

export function isValidColor(c: Color): boolean {
  return [c.r, c.g, c.b].every((v) => Number.isInteger(v) && v >= 0 && v <= 255);
}

export function colorToKey(c: Color): number {
  return (c.r << 16) | (c.g << 8) | c.b;
}

export function keyToColor(key: number): Color {
  return { r: (key >> 16) & 0xff, g: (key >> 8) & 0xff, b: key & 0xff };
}

export function colorToHex(c: Color): string {
  return colorToKey(c).toString(16).padStart(6, '0');
}

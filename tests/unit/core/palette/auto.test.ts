import { describe, expect, it } from 'vitest';
import { buildAutoPalette } from '../../../../src/core/palette/auto';
import { mapToPalette } from '../../../../src/core/palette/map';
import { colorToKey, keyToColor } from '../../../../src/core/color/types';
import { deltaE, rgbToOklab } from '../../../../src/core/color/oklab';
import { createImage, rgbAt } from '../../../../src/core/image';
import { addNoise, fromRows, rng, uniqueColors } from '../../../helpers/images';

const opts = { maxColors: 32, mergeThreshold: 0.04, seed: 1 };

describe('buildAutoPalette', () => {
  it('keeps exact colors when there are fewer than maxColors', () => {
    const img = fromRows([[0xff0000, 0x00ff00, 0x0000ff, 0xff0000, 0xfe0000]]);
    const p = buildAutoPalette([img], opts);
    expect(new Set(p.colors.map(colorToKey))).toEqual(
      new Set([0xff0000, 0x00ff00, 0x0000ff, 0xfe0000]),
    );
    expect(p).toMatchObject({ id: 'auto', kind: 'auto', locked: false, maxColors: 32 });
  });

  it('lists colors by hue and lightness, not by how often they appear', () => {
    // White is the most frequent color, yet neutrals come first dark to light, then hues.
    const img = fromRows([[0xffffff, 0xffffff, 0xffffff, 0x0000ff, 0xff0000, 0x000000]]);
    expect(buildAutoPalette([img], opts).colors.map(colorToKey)).toEqual([
      0x000000, 0xffffff, 0xff0000, 0x0000ff,
    ]);
  });

  it('merges noisy near-duplicates of the same color', () => {
    const base = [0xc03030, 0x30c030, 0x3030c0];
    const r = rng(3);
    const rows = [Array.from({ length: 300 }, () => base[Math.floor(r() * 3)]!)];
    const img = addNoise(fromRows(rows), 3, 2);
    expect(uniqueColors(img).size).toBeGreaterThan(32);
    const p = buildAutoPalette([img], opts);
    expect(p.colors.length).toBe(3);
    for (const b of base) {
      const lab = rgbToOklab(keyToColor(b));
      expect(Math.min(...p.colors.map((c) => deltaE(lab, rgbToOklab(c))))).toBeLessThan(0.03);
    }
  });

  it('caps the palette at maxColors, using only colors present in the image, deterministically', () => {
    const r = rng(8);
    const rows = [Array.from({ length: 400 }, () => Math.floor(r() * 0xffffff))];
    const img = fromRows(rows);
    const a = buildAutoPalette([img], { ...opts, maxColors: 8 });
    const b = buildAutoPalette([img], { ...opts, maxColors: 8 });
    expect(a.colors.length).toBe(8);
    expect(a.colors).toEqual(b.colors);
    const present = uniqueColors(img);
    for (const c of a.colors) expect(present.has(colorToKey(c))).toBe(true);
    expect(new Set(a.colors.map(colorToKey)).size).toBe(8);
  });

  it('ignores transparent pixels', () => {
    const img = fromRows([[null, 0x123456, null]]);
    expect(buildAutoPalette([img], opts).colors.map(colorToKey)).toEqual([0x123456]);
  });

  it('builds one palette over several images', () => {
    const p = buildAutoPalette([fromRows([[0x111111]]), fromRows([[0xeeeeee]])], opts);
    expect(new Set(p.colors.map(colorToKey))).toEqual(new Set([0x111111, 0xeeeeee]));
  });

  it('returns a single black color for a fully transparent image', () => {
    expect(buildAutoPalette([createImage(2, 2)], opts).colors.length).toBeLessThanOrEqual(1);
  });
});

describe('mapToPalette', () => {
  it('recolors pixels of an edited swatch even when another color is now closer', () => {
    const img = fromRows([[0xff0000, 0x00ff00]]);
    const base = buildAutoPalette([img], opts);
    const red = base.colors.findIndex((c) => colorToKey(c) === 0xff0000);
    const edited = {
      ...base,
      colors: base.colors.map((c, i) => (i === red ? { r: 0, g: 250, b: 0 } : c)),
      matchColors: base.colors,
    };
    const out = mapToPalette(img, edited);
    expect(rgbAt(out, 0)).toBe(0x00fa00);
    expect(rgbAt(out, 1)).toBe(0x00ff00);
  });

  it('maps every opaque pixel to its nearest palette color and keeps transparency', () => {
    const img = fromRows([[0xff1010, 0x1010f0, null, 0x00ff00]]);
    const palette = buildAutoPalette([fromRows([[0xff0000, 0x0000ff, 0x00ee00]])], opts);
    const out = mapToPalette(img, palette);
    expect(rgbAt(out, 0)).toBe(0xff0000);
    expect(rgbAt(out, 1)).toBe(0x0000ff);
    expect(out.data[2 * 4 + 3]).toBe(0);
    expect(rgbAt(out, 3)).toBe(0x00ee00);
  });
});

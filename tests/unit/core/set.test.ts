import { describe, expect, it } from 'vitest';
import { processSet } from '../../../src/core/set';
import { DEFAULT_SETTINGS } from '../../../src/core/settings';
import { PixfectError } from '../../../src/core/errors';
import { editPaletteColor } from '../../../src/core/palette/edit';
import { colorToKey } from '../../../src/core/color/types';
import { createImage } from '../../../src/core/image';
import { addNoise, blur, scaleNearest, uniqueColors } from '../../helpers/images';
import { creatureSprite } from '../../helpers/sprites';

const hero = creatureSprite(20, 77, 6);
function frame(i: number, offset: number) {
  const d = new Uint8ClampedArray(hero.data);
  for (let p = 0; p < d.length; p += 4) d[p + 1] = (d[p + 1] ?? 0) + (i - 2) * 3;
  return addNoise(blur(scaleNearest(createImage(20, 20, d), 7, offset)), 4, 10 + i);
}
const members = [0, 1, 2, 3, 4].map((i) => ({ id: `f${i}`, image: frame(i, i % 3) }));

describe('processSet()', () => {
  it('requires at least two members', () => {
    expect(() => processSet(members.slice(0, 1), { ...DEFAULT_SETTINGS })).toThrow(PixfectError);
  });

  it('shares one cell size, detects offsets per image and applies one palette to all', () => {
    const out = processSet(members, { ...DEFAULT_SETTINGS, maxColors: 8 });
    expect(out.results.map((r) => r.sourceId)).toEqual(['f0', 'f1', 'f2', 'f3', 'f4']);
    const cells = new Set(out.results.map((r) => r.grid.cellWidth));
    expect(cells.size).toBe(1);
    expect([...cells][0]).toBeCloseTo(7, 0);
    for (const r of out.results) {
      expect(r.pixels.width).toBe(20);
      expect(r.palette).toBe(out.palette);
    }
    expect(out.palette.colors.length).toBeLessThanOrEqual(8);
    const allowed = new Set(out.palette.colors.map(colorToKey));
    for (const r of out.results)
      for (const c of uniqueColors(r.pixels)) expect(allowed.has(c)).toBe(true);
  });

  it('editing a shared palette color changes every result', () => {
    const first = processSet(members, { ...DEFAULT_SETTINGS, maxColors: 8 });
    const edited = editPaletteColor(first.palette, 0, { r: 1, g: 2, b: 3 });
    const second = processSet(
      members,
      { ...DEFAULT_SETTINGS, paletteMode: 'imported', paletteRef: edited.id },
      { palette: edited },
    );
    for (const r of second.results) expect(uniqueColors(r.pixels).has(0x010203)).toBe(true);
  });

  it('uses the manual grid for every member when one is set', () => {
    const out = processSet(members, {
      ...DEFAULT_SETTINGS,
      grid: { cellWidth: 14, cellHeight: 14, offsetX: 0, offsetY: 0 },
    });
    for (const r of out.results) expect(r.grid.source).toBe('manual');
  });

  it('reuses cached detections', () => {
    const cache = new Map();
    processSet(members, { ...DEFAULT_SETTINGS }, { gridCache: cache });
    expect(cache.size).toBe(5);
  });
});

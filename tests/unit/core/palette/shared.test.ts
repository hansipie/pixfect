import { describe, expect, it } from 'vitest';
import { buildAutoPalette } from '../../../../src/core/palette/auto';
import { mapToPalette } from '../../../../src/core/palette/map';
import { colorToKey } from '../../../../src/core/color/types';
import { createImage } from '../../../../src/core/image';
import { uniqueColors } from '../../../helpers/images';
import { creatureSprite } from '../../../helpers/sprites';

function tint(img: ReturnType<typeof creatureSprite>, d: number) {
  const data = new Uint8ClampedArray(img.data);
  for (let i = 0; i < data.length; i += 4) data[i] = (data[i] ?? 0) + d;
  return createImage(img.width, img.height, data);
}

describe('shared palette (ImageSet.sharedPalette)', () => {
  it('one palette built over several tinted images serves all of them', () => {
    const base = creatureSprite(16, 5, 6);
    const images = [tint(base, -6), base, tint(base, 6)];
    const palette = buildAutoPalette(images, { maxColors: 6, mergeThreshold: 0.04, seed: 1 });
    const allowed = new Set(palette.colors.map(colorToKey));
    const mapped = images.map((img) => mapToPalette(img, palette));
    for (const m of mapped) for (const c of uniqueColors(m)) expect(allowed.has(c)).toBe(true);
    // The tint differences disappear: every image maps to the same pixels.
    expect(mapped[0]?.data).toEqual(mapped[1]?.data);
    expect(mapped[2]?.data).toEqual(mapped[1]?.data);
  });
});

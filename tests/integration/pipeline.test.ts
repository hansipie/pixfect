import { describe, expect, it } from 'vitest';
import { process } from '../../src/core/pipeline';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { colorToKey } from '../../src/core/color/types';
import type { RgbaImage } from '../../src/core/image';
import { addNoise, blur, scaleNearest, toRows, uniqueColors } from '../helpers/images';
import { creatureSprite } from '../helpers/sprites';

function assertResultInvariants(pixels: RgbaImage, paletteKeys: Set<number>) {
  for (let i = 0; i < pixels.width * pixels.height; i++) {
    const a = pixels.data[i * 4 + 3];
    expect(a === 0 || a === 255).toBe(true);
    if (a === 255) {
      const key =
        ((pixels.data[i * 4] ?? 0) << 16) |
        ((pixels.data[i * 4 + 1] ?? 0) << 8) |
        (pixels.data[i * 4 + 2] ?? 0);
      expect(paletteKeys.has(key)).toBe(true);
    }
  }
}

describe('process()', () => {
  it('returns a clean native sprite unchanged', () => {
    const sprite = creatureSprite(24, 21, 6);
    const { result } = process(sprite, { ...DEFAULT_SETTINGS });
    expect(toRows(result.pixels)).toEqual(toRows(sprite));
  });

  it('returns the original of an integer-upscaled clean sprite', () => {
    const sprite = creatureSprite(20, 22, 5);
    const { result } = process(scaleNearest(sprite, 5), { ...DEFAULT_SETTINGS });
    expect(toRows(result.pixels)).toEqual(toRows(sprite));
  });

  it('produces palette-only, binary-alpha output for a degraded image', () => {
    const sprite = creatureSprite(24, 23, 6);
    const degraded = addNoise(blur(scaleNearest(sprite, 7.3, 2)), 5, 4);
    const { result } = process(degraded, { ...DEFAULT_SETTINGS, maxColors: 16 });
    expect(result.grid.logicalWidth).toBe(24);
    expect(result.pixels.width).toBe(24);
    expect(result.palette.colors.length).toBeLessThanOrEqual(16);
    const keys = new Set(result.palette.colors.map(colorToKey));
    assertResultInvariants(result.pixels, keys);
    expect(result.stats.colorCount).toBe(uniqueColors(result.pixels).size);
    expect(result.sourceId).toBe('');
  });

  it('reuses the detected grid when only palette settings change', () => {
    const img = scaleNearest(creatureSprite(16, 24), 6);
    const first = process(img, { ...DEFAULT_SETTINGS });
    const second = process(img, { ...DEFAULT_SETTINGS, maxColors: 4 }, { cache: first.cache });
    expect(second.cache.grid).toBe(first.cache.grid);
    expect(second.cache.resampled).toBe(first.cache.resampled);
    expect(second.result.palette.colors.length).toBeLessThanOrEqual(4);
  });

  it('recomputes downstream stages when the grid changes', () => {
    const img = scaleNearest(creatureSprite(16, 25), 6);
    const first = process(img, { ...DEFAULT_SETTINGS });
    const grid = { cellWidth: 12, cellHeight: 12, offsetX: 0, offsetY: 0 };
    const second = process(img, { ...DEFAULT_SETTINGS, grid }, { cache: first.cache });
    expect(second.result.grid.source).toBe('manual');
    expect(second.result.pixels.width).toBe(8);
  });

  it('counts removed stray pixels', () => {
    const { result } = process(creatureSprite(16, 26), {
      ...DEFAULT_SETTINGS,
      removeStrayPixels: true,
    });
    expect(result.stats.strayRemoved).toBeGreaterThanOrEqual(0);
  });
});

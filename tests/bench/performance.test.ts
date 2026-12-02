/**
 * SC-005 for the processing core: a 1024×1024 input gives a first result within 3 s and a
 * setting change is reflected within 1 s. (Decoding and drawing are measured by the E2E suite.)
 */
import { describe, expect, it } from 'vitest';
import { process } from '../../src/core/pipeline';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { addNoise, blur, scaleNearest } from '../helpers/images';
import { creatureSprite } from '../helpers/sprites';

describe('performance (SC-005)', () => {
  const img = addNoise(blur(scaleNearest(creatureSprite(64, 3, 8), 16)), 4, 1);

  it('processes a 1024×1024 image in under 3 s and re-processes setting changes in under 1 s', () => {
    expect([img.width, img.height]).toEqual([1024, 1024]);
    let t = performance.now();
    const first = process(img, { ...DEFAULT_SETTINGS });
    const firstMs = performance.now() - t;
    expect(first.result.pixels.width).toBe(64);

    t = performance.now();
    process(img, { ...DEFAULT_SETTINGS, maxColors: 8, background: 'auto' }, { cache: first.cache });
    const changeMs = performance.now() - t;

    t = performance.now();
    process(
      img,
      { ...DEFAULT_SETTINGS, grid: { cellWidth: 16, cellHeight: 16, offsetX: 0, offsetY: 0 } },
      { cache: first.cache },
    );
    const gridMs = performance.now() - t;

    console.log(
      `1024² first ${firstMs.toFixed(0)} ms, palette/background ${changeMs.toFixed(0)} ms, manual grid ${gridMs.toFixed(0)} ms`,
    );
    expect(firstMs).toBeLessThan(3000);
    expect(changeMs).toBeLessThan(1000);
    expect(gridMs).toBeLessThan(1000);
  }, 20_000);
});

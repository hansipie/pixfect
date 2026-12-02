import { describe, expect, it } from 'vitest';
import { createImage, MAX_DIMENSION, getPixel, setPixel } from '../../../src/core/image';
import { PixfectError } from '../../../src/core/errors';

describe('RgbaImage', () => {
  it('creates a transparent image of the requested size', () => {
    const img = createImage(3, 2);
    expect(img.width).toBe(3);
    expect(img.height).toBe(2);
    expect(img.data.length).toBe(3 * 2 * 4);
    expect([...img.data].every((v) => v === 0)).toBe(true);
  });

  it.each([
    [0, 1],
    [1, 0],
    [MAX_DIMENSION + 1, 1],
    [1, MAX_DIMENSION + 1],
    [1.5, 2],
  ])('rejects invalid dimensions %s x %s', (w, h) => {
    expect(() => createImage(w, h)).toThrow(PixfectError);
  });

  it('accepts the maximum dimension', () => {
    expect(() => createImage(MAX_DIMENSION, 1)).not.toThrow();
  });

  it('rejects data whose length does not match width x height x 4', () => {
    expect(() => createImage(2, 2, new Uint8ClampedArray(15))).toThrow(PixfectError);
  });

  it('reads and writes pixels', () => {
    const img = createImage(2, 2);
    setPixel(img, 1, 1, [10, 20, 30, 255]);
    expect(getPixel(img, 1, 1)).toEqual([10, 20, 30, 255]);
    expect(getPixel(img, 0, 0)).toEqual([0, 0, 0, 0]);
  });
});

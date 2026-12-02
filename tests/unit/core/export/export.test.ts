import { describe, expect, it } from 'vitest';
import { upscale } from '../../../../src/core/export/upscale';
import { exportFileName, pastedFileName } from '../../../../src/core/export/naming';
import { getPixel } from '../../../../src/core/image';
import { PixfectError } from '../../../../src/core/errors';
import { randomSprite } from '../../../helpers/images';

describe('upscale', () => {
  it('turns each pixel into an N×N block of the same color', () => {
    const img = randomSprite(5, 3, 1);
    const big = upscale(img, 4);
    expect(big.width).toBe(20);
    expect(big.height).toBe(12);
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 20; x++)
        expect(getPixel(big, x, y)).toEqual(getPixel(img, Math.floor(x / 4), Math.floor(y / 4)));
  });

  it('returns an equal copy at 1x', () => {
    const img = randomSprite(3, 3, 2);
    expect(upscale(img, 1).data).toEqual(img.data);
  });

  it.each([0, 33, 1.5])('rejects factor %s', (f) => {
    expect(() => upscale(randomSprite(2, 2, 1), f)).toThrow(PixfectError);
  });

  it('rejects results larger than the maximum image size', () => {
    expect(() => upscale(randomSprite(200, 2, 1), 32)).toThrow(PixfectError);
  });
});

describe('export naming', () => {
  it.each([
    ['knight.png', 1, 'knight-pixfect.png'],
    ['knight.png', 8, 'knight-pixfect-x8.png'],
    ['a.b.JPEG', 1, 'a.b-pixfect.png'],
    ['noext', 2, 'noext-pixfect-x2.png'],
    ['pasted-3.png', 1, 'pasted-3-pixfect.png'],
  ])('%s at x%s → %s', (name, scale, expected) => {
    expect(exportFileName(name, scale)).toBe(expected);
  });

  it('names pasted images', () => {
    expect(pastedFileName(1)).toBe('pasted-1.png');
  });
});

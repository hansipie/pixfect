import { describe, expect, it } from 'vitest';
import { resample } from '../../../../src/core/resample/resample';
import { manualGrid } from '../../../../src/core/grid/manualGrid';
import { createImage, rgbAt } from '../../../../src/core/image';
import {
  addNoise,
  blur,
  fromRows,
  randomSprite,
  scaleNearest,
  toRows,
} from '../../../helpers/images';
import { deltaE, rgbToOklab } from '../../../../src/core/color/oklab';
import { keyToColor } from '../../../../src/core/color/types';

describe('resample', () => {
  it('recovers an integer-upscaled image exactly', () => {
    const sprite = randomSprite(10, 7, 3);
    const big = scaleNearest(sprite, 4);
    const out = resample(big, manualGrid(4, 4, 0, 0, big.width, big.height), { edgeMargin: 0.2 });
    expect(toRows(out)).toEqual(toRows(sprite));
  });

  it('only outputs colors present in the corresponding source cell', () => {
    const big = addNoise(blur(scaleNearest(randomSprite(8, 8, 4), 6)), 6, 1);
    const grid = manualGrid(6, 6, 0, 0, big.width, big.height);
    const out = resample(big, grid, { edgeMargin: 0.2 });
    for (let cy = 0; cy < 8; cy++)
      for (let cx = 0; cx < 8; cx++) {
        const color = rgbAt(out, cy * 8 + cx);
        const cellColors = new Set<number>();
        for (let y = cy * 6; y < cy * 6 + 6; y++)
          for (let x = cx * 6; x < cx * 6 + 6; x++) cellColors.add(rgbAt(big, y * big.width + x));
        expect(cellColors.has(color)).toBe(true);
      }
  });

  it('skips blurred cell borders using the edge margin', () => {
    const A = 0x2040ff;
    const B = 0xff8000;
    const rows = Array.from({ length: 10 }, (_, y) =>
      Array.from({ length: 10 }, (_, x) => (x >= 2 && x < 8 && y >= 2 && y < 8 ? A : B)),
    );
    const img = fromRows(rows);
    const grid = manualGrid(10, 10, 0, 0, 10, 10);
    expect(toRows(resample(img, grid, { edgeMargin: 0.2 }))).toEqual([[A]]);
    expect(toRows(resample(img, grid, { edgeMargin: 0 }))).toEqual([[B]]);
  });

  it('does not create blended shades between two colors', () => {
    const A = 0x101010;
    const B = 0xf0f0f0;
    const sprite = fromRows([[A, B, A, B, A, B]]);
    const big = blur(scaleNearest(sprite, 8), 2);
    const out = resample(big, manualGrid(8, 8, 0, 0, big.width, big.height), { edgeMargin: 0.2 });
    for (let i = 0; i < 6; i++) {
      const c = rgbToOklab(keyToColor(rgbAt(out, i)));
      const near = Math.min(
        deltaE(c, rgbToOklab(keyToColor(A))),
        deltaE(c, rgbToOklab(keyToColor(B))),
      );
      expect(near).toBeLessThan(0.03);
    }
  });

  it('keeps mostly transparent cells transparent', () => {
    const img = createImage(4, 4);
    img.data.set([255, 0, 0, 255], 0);
    const out = resample(img, manualGrid(4, 4, 0, 0, 4, 4), { edgeMargin: 0 });
    expect(out.data[3]).toBe(0);
  });

  it('works on uneven cuts', () => {
    const img = fromRows([[1, 1, 2, 2, 2, 3]]);
    const grid = { ...manualGrid(2, 1, 0, 0, 6, 1), cutsX: [0, 2, 5, 6], logicalWidth: 3 };
    expect(toRows(resample(img, grid, { edgeMargin: 0 }))).toEqual([[1, 2, 3]]);
  });
});

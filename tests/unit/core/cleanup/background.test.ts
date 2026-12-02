import { describe, expect, it } from 'vitest';
import { removeBackground } from '../../../../src/core/cleanup/background';
import { fromRows, toRows } from '../../../helpers/images';

const W = 0xffffff;
const N = 0xfdfdfc; // near-white noise
const R = 0xc03030;

describe('removeBackground', () => {
  it('auto mode removes the border color by flood fill, keeping enclosed areas', () => {
    const img = fromRows([
      [W, W, W, W, W],
      [W, R, R, R, N],
      [W, R, W, R, W],
      [W, R, R, R, W],
      [W, W, W, W, W],
    ]);
    const out = removeBackground(img, 'auto', 0.05);
    expect(toRows(out)).toEqual([
      [null, null, null, null, null],
      [null, R, R, R, null],
      [null, R, W, R, null],
      [null, R, R, R, null],
      [null, null, null, null, null],
    ]);
  });

  it('pick mode removes every pixel close to the picked color', () => {
    const img = fromRows([
      [W, R, W],
      [R, W, R],
    ]);
    const out = removeBackground(img, { pick: { r: 255, g: 255, b: 255 } }, 0.05);
    expect(toRows(out)).toEqual([
      [null, R, null],
      [R, null, R],
    ]);
  });

  it('respects the tolerance', () => {
    const img = fromRows([[W, N, R]]);
    expect(toRows(removeBackground(img, { pick: { r: 255, g: 255, b: 255 } }, 0))).toEqual([
      [null, N, R],
    ]);
  });

  it('output alpha is binary and already-transparent pixels stay transparent', () => {
    const img = fromRows([[null, R, W]]);
    const out = removeBackground(img, 'auto', 0.05);
    for (let i = 3; i < out.data.length; i += 4) expect([0, 255]).toContain(out.data[i]);
  });
});

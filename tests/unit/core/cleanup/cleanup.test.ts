import { describe, expect, it } from 'vitest';
import { binarizeAlpha } from '../../../../src/core/cleanup/alpha';
import { removeStrayPixels } from '../../../../src/core/cleanup/stray';
import { createImage } from '../../../../src/core/image';
import { fromRows, toRows } from '../../../helpers/images';

describe('binarizeAlpha', () => {
  it('maps alpha to 0 or 255 and clears the color of transparent pixels', () => {
    const img = createImage(3, 1);
    img.data.set([10, 20, 30, 40, 50, 60, 70, 200, 80, 90, 100, 128]);
    const out = binarizeAlpha(img);
    expect([...out.data]).toEqual([0, 0, 0, 0, 50, 60, 70, 255, 80, 90, 100, 255]);
  });
});

describe('removeStrayPixels', () => {
  const S = 0xd9a066; // skin
  const N = 0xd29c62; // noisy near-skin shade
  const E = 0x222034; // dark eye
  const L = 0x5b6ee1; // line color

  it('replaces an isolated near-identical shade with the surrounding color', () => {
    const img = fromRows([
      [S, S, S],
      [S, N, S],
      [S, S, S],
    ]);
    const { img: out, removed } = removeStrayPixels(img);
    expect(removed).toBe(1);
    expect(toRows(out)).toEqual([
      [S, S, S],
      [S, S, S],
      [S, S, S],
    ]);
  });

  it('keeps a deliberate high-contrast single pixel such as an eye', () => {
    const img = fromRows([
      [S, S, S],
      [S, E, S],
      [S, S, S],
    ]);
    expect(removeStrayPixels(img).removed).toBe(0);
  });

  it('preserves one-pixel lines', () => {
    const img = fromRows([
      [S, L, S],
      [S, L, S],
      [S, L, S],
    ]);
    expect(toRows(removeStrayPixels(img).img)).toEqual(toRows(img));
  });

  it('ignores transparent pixels and handles image borders', () => {
    const img = fromRows([
      [N, S],
      [S, S],
    ]);
    expect(removeStrayPixels(img).removed).toBe(1);
    const t = fromRows([[null, S, S]]);
    expect(removeStrayPixels(t).removed).toBe(0);
  });
});

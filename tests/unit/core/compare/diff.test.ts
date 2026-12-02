import { describe, expect, it } from 'vitest';
import { DIFF_COLOR, diffImage } from '../../../../src/core/compare/diff';
import { createImage, getPixel, setPixel } from '../../../../src/core/image';

/** 4×4 source made of 2×2 blocks, and the matching 2×2 result on cuts [0, 2, 4]. */
function setup() {
  const source = createImage(4, 4);
  const result = createImage(2, 2);
  const colors: [number, number, number][] = [
    [200, 40, 40],
    [40, 200, 40],
    [40, 40, 200],
    [220, 220, 40],
  ];
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      const c = colors[(y >> 1) * 2 + (x >> 1)]!;
      setPixel(source, x, y, [...c, 255]);
    }
  colors.forEach((c, i) => setPixel(result, i % 2, i >> 1, [...c, 255]));
  return { source, result, grid: { cutsX: [0, 2, 4], cutsY: [0, 2, 4] } };
}

const isRed = (px: readonly number[]) =>
  px[0]! > 150 && px[0]! > px[1]! + 60 && px[0]! > px[2]! + 60;

describe('diffImage', () => {
  it('reports no change when the result reproduces every cell, and dims the original', () => {
    const { source, result, grid } = setup();
    const d = diffImage(source, result, grid);
    expect(d.changedRatio).toBe(0);
    expect(d.image.width).toBe(4);
    expect(d.image.height).toBe(4);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const [r, g, b, a] = getPixel(d.image, x, y);
        expect(a).toBe(255);
        expect(r).toBe(g); // grayscale
        expect(g).toBe(b);
        expect(r).toBeLessThan(140); // dimmed
      }
  });

  it('highlights in red the source pixels whose color the result changed', () => {
    const { source, result, grid } = setup();
    setPixel(source, 3, 0, [0, 0, 0, 255]); // a stray dark pixel inside the green cell
    const d = diffImage(source, result, grid);
    expect(isRed(getPixel(d.image, 3, 0))).toBe(true);
    expect(isRed(getPixel(d.image, 2, 0))).toBe(false);
    expect(d.changedRatio).toBeCloseTo(1 / 16);
  });

  it('ignores imperceptible differences (below the threshold)', () => {
    const { source, result, grid } = setup();
    setPixel(source, 0, 0, [202, 41, 39, 255]);
    expect(diffImage(source, result, grid).changedRatio).toBe(0);
  });

  it('a bigger difference is drawn more intensely', () => {
    const { source, result, grid } = setup();
    setPixel(source, 0, 0, [170, 40, 40, 255]); // moderately different red
    setPixel(source, 1, 0, [0, 0, 0, 255]); // very different
    const d = diffImage(source, result, grid);
    const weak = getPixel(d.image, 0, 0);
    const strong = getPixel(d.image, 1, 0);
    expect(strong[0]! - strong[1]!).toBeGreaterThan(weak[0]! - weak[1]!);
    expect(getPixel(d.image, 1, 0).slice(0, 3)).toEqual([...DIFF_COLOR]);
  });

  it('counts removed background (opaque → transparent) as a change', () => {
    const { source, result, grid } = setup();
    setPixel(result, 0, 0, [0, 0, 0, 0]);
    const d = diffImage(source, result, grid);
    expect(d.changedRatio).toBeCloseTo(4 / 16);
    expect(isRed(getPixel(d.image, 0, 0))).toBe(true);
  });

  it('treats pixels transparent on both sides as unchanged', () => {
    const { source, result, grid } = setup();
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const)
      setPixel(source, x, y, [0, 0, 0, 0]);
    setPixel(result, 0, 0, [0, 0, 0, 0]);
    expect(diffImage(source, result, grid).changedRatio).toBe(0);
  });

  it('leaves pixels outside the grid uncompared', () => {
    const source = createImage(5, 4);
    const result = createImage(2, 2);
    // Grid covers x 0..3 only; column 4 is outside, and differs from everything.
    for (let y = 0; y < 4; y++) setPixel(source, 4, y, [255, 255, 255, 255]);
    const d = diffImage(source, result, { cutsX: [0, 2, 4], cutsY: [0, 2, 4] });
    // Inside: transparent result vs transparent source = unchanged; outside: not counted.
    expect(d.changedRatio).toBe(0);
    expect(isRed(getPixel(d.image, 4, 0))).toBe(false);
  });
});

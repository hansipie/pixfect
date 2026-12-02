import { describe, expect, it } from 'vitest';
import { manualGrid } from '../../../../src/core/grid/manualGrid';
import { PixfectError } from '../../../../src/core/errors';

describe('manualGrid', () => {
  it('builds cuts from cell size and offset and marks the grid manual', () => {
    const g = manualGrid(8, 8, 0, 0, 64, 32);
    expect(g.cutsX).toEqual([0, 8, 16, 24, 32, 40, 48, 56, 64]);
    expect(g.cutsY).toEqual([0, 8, 16, 24, 32]);
    expect(g).toMatchObject({ source: 'manual', confidence: 1, logicalWidth: 8, logicalHeight: 4 });
  });

  it('supports non-integer cells and offsets: wide border cells kept, thin slivers dropped', () => {
    const g = manualGrid(8.5, 8.5, 5, 5, 40, 40);
    // [0,5) is wider than half a cell → kept; [39,40) is a 1 px sliver → dropped.
    expect(g.cutsX).toEqual([0, 5, 14, 22, 31, 39]);
  });

  it('drops thin border slivers', () => {
    const g = manualGrid(8, 8, 2, 0, 34, 8);
    expect(g.cutsX).toEqual([2, 10, 18, 26, 34]);
  });

  it.each([
    [0.5, 8, 0, 0],
    [8, 65, 0, 0],
    [8, 8, 8, 0],
    [8, 8, 0, -1],
  ])('rejects cell %s×%s offset %s,%s', (cw, ch, ox, oy) => {
    expect(() => manualGrid(cw, ch, ox, oy, 64, 64)).toThrow(PixfectError);
  });
});

import { describe, expect, it } from 'vitest';
import { detectGrid } from '../../../../src/core/grid/detectGrid';
import { createImage } from '../../../../src/core/image';
import { addNoise, blur, randomSprite, rng, scaleNearest } from '../../../helpers/images';
import { creatureSprite } from '../../../helpers/sprites';

function expectStrictlyIncreasing(cuts: number[]) {
  for (let i = 1; i < cuts.length; i++) expect(cuts[i]!).toBeGreaterThan(cuts[i - 1]!);
}

describe('detectGrid', () => {
  it('finds an exact integer grid', () => {
    const img = scaleNearest(randomSprite(16, 12, 1), 8);
    const g = detectGrid(img);
    expect(g.cellWidth).toBeCloseTo(8, 1);
    expect(g.cellHeight).toBeCloseTo(8, 1);
    expect(g.logicalWidth).toBe(16);
    expect(g.logicalHeight).toBe(12);
    expect(g.cutsX).toEqual(Array.from({ length: 17 }, (_, i) => i * 8));
    expect(g.cutsY).toEqual(Array.from({ length: 13 }, (_, i) => i * 8));
    expect(g.confidence).toBeGreaterThan(0.7);
    expect(g.source).toBe('auto');
  });

  it('finds a non-integer scale with an offset', () => {
    const img = scaleNearest(randomSprite(20, 20, 2), 8.4, 3);
    const g = detectGrid(img);
    expect(g.cellWidth).toBeCloseTo(8.4, 1);
    expect(g.logicalWidth).toBe(20);
    expect(g.logicalHeight).toBe(20);
    expect(g.offsetX).toBeGreaterThanOrEqual(0);
    expect(g.offsetX).toBeLessThan(g.cellWidth);
    expectStrictlyIncreasing(g.cutsX);
    // Every interior cut lies on a true boundary (within one source pixel).
    for (let k = 1; k < 20; k++) {
      const truth = Math.floor(3 + k * 8.4);
      expect(g.cutsX.some((c) => Math.abs(c - truth) <= 1)).toBe(true);
    }
  });

  it('survives blur and noise', () => {
    const img = addNoise(blur(scaleNearest(creatureSprite(24, 7), 6.7, 2)), 5, 3);
    const g = detectGrid(img);
    expect(g.logicalWidth).toBe(24);
    expect(g.logicalHeight).toBe(24);
    expect(g.confidence).toBeGreaterThan(0.5);
  });

  it('follows drifting cells (8/9 alternation) exactly', () => {
    const widths = Array.from({ length: 16 }, (_, i) => (i % 2 === 0 ? 8 : 9));
    const bounds = [0];
    for (const w of widths) bounds.push(bounds[bounds.length - 1]! + w);
    const total = bounds[bounds.length - 1]!;
    const r = rng(5);
    const colors = widths.map(() => [
      Math.floor(r() * 255),
      Math.floor(r() * 255),
      Math.floor(r() * 255),
    ]);
    const img = createImage(total, 40);
    for (let y = 0; y < 40; y++)
      for (let c = 0; c < widths.length; c++)
        for (let x = bounds[c]!; x < bounds[c + 1]!; x++) {
          const band = Math.floor(y / 8) % 2;
          const [cr, cg, cb] = colors[(c + band) % colors.length]!;
          img.data.set([cr!, cg!, cb!, 255], (y * total + x) * 4);
        }
    const g = detectGrid(img);
    expect(g.cellWidth).toBeCloseTo(8.5, 1);
    expect(g.cutsX).toEqual(bounds);
  });

  it('does not pick a harmonic of the true scale', () => {
    const g = detectGrid(scaleNearest(randomSprite(24, 24, 9), 6));
    expect(g.cellWidth).toBeCloseTo(6, 1);
    expect(g.logicalWidth).toBe(24);
  });

  it('treats clean native pixel art as one pixel per cell with good confidence', () => {
    const sprite = creatureSprite(32, 4);
    const g = detectGrid(sprite);
    expect(g.cellWidth).toBe(1);
    expect(g.logicalWidth).toBe(32);
    expect(g.logicalHeight).toBe(32);
    expect(g.confidence).toBeGreaterThanOrEqual(0.5);
  });

  it('reports low confidence on non-periodic content', () => {
    const r = rng(11);
    const img = createImage(200, 150);
    for (let y = 0; y < 150; y++)
      for (let x = 0; x < 200; x++) {
        const v = Math.round(128 + 60 * Math.sin(x / 17) * Math.cos(y / 23) + (r() - 0.5) * 40);
        img.data.set([v, (v + x) & 255, (v + y) & 255, 255], (y * 200 + x) * 4);
      }
    expect(detectGrid(img).confidence).toBeLessThan(0.5);
  });

  it('reports low confidence on JPEG-like 8×8 blocks of a smooth photo', () => {
    const r = rng(12);
    const img = createImage(240, 160);
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 240; x++) {
        // Smooth content, quantized per 8×8 block like a heavily compressed JPEG.
        const bx = Math.floor(x / 8) * 8;
        const by = Math.floor(y / 8) * 8;
        const v = 128 + 80 * Math.sin(bx / 29) * Math.cos(by / 37) + (r() - 0.5) * 6;
        img.data.set([v, (v * 1.3 + bx) % 256, (255 - v + by) % 256, 255], (y * 240 + x) * 4);
      }
    expect(detectGrid(img).confidence).toBeLessThan(0.5);
  });

  it('handles tiny images', () => {
    const g = detectGrid(createImage(1, 1));
    expect(g.logicalWidth).toBe(1);
    expect(g.logicalHeight).toBe(1);
  });

  describe('diagnostics', () => {
    it('records no reason for a clean, confident grid', () => {
      const sprite = randomSprite(16, 12, 3);
      const g = detectGrid(scaleNearest(sprite, 8));
      expect(g.confidence).toBeGreaterThan(0.7);
      expect(g.diagnostics?.reasons).toEqual([]);
      expect(g.diagnostics?.nativeFallback).toBe(false);
      expect(g.diagnostics?.contrastX).toBeGreaterThan(0.45);
      expect(g.diagnostics?.coverageY).toBeGreaterThan(0.45);
    });

    it('explains a native fallback on an image with too many colors', () => {
      // A native sprite whose colors vary slightly (noise): many colors, no real grid.
      const img = addNoise(creatureSprite(48, 4), 6, 5);
      const g = detectGrid(img);
      expect(g.confidence).toBe(0.2);
      expect(g.diagnostics?.nativeFallback).toBe(true);
      expect(g.diagnostics?.reasons).toContain('no-grid-too-many-colors');
      expect(g.diagnostics?.colorCount).toBeGreaterThan(256);
    });

    it('reports a photo-like grid', () => {
      const r = rng(12);
      const img = createImage(240, 160);
      for (let y = 0; y < 160; y++)
        for (let x = 0; x < 240; x++) {
          const bx = Math.floor(x / 8) * 8;
          const by = Math.floor(y / 8) * 8;
          const v = 128 + 80 * Math.sin(bx / 29) * Math.cos(by / 37) + (r() - 0.5) * 6;
          img.data.set([v, (v * 1.3 + bx) % 256, (255 - v + by) % 256, 255], (y * 240 + x) * 4);
        }
      const g = detectGrid(img);
      expect(g.confidence).toBeLessThan(0.5);
      expect(g.diagnostics?.reasons.length).toBeGreaterThan(0);
    });
  });
});

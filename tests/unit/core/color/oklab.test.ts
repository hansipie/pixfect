import { describe, expect, it } from 'vitest';
import { deltaE, oklabToRgb, rgbToOklab } from '../../../../src/core/color/oklab';

describe('Oklab', () => {
  it('maps white and black to known reference values', () => {
    const white = rgbToOklab({ r: 255, g: 255, b: 255 });
    expect(white.L).toBeCloseTo(1, 3);
    expect(white.a).toBeCloseTo(0, 3);
    expect(white.b).toBeCloseTo(0, 3);
    const black = rgbToOklab({ r: 0, g: 0, b: 0 });
    expect(black.L).toBeCloseTo(0, 5);
  });

  it('maps pure red close to the published Oklab value', () => {
    const red = rgbToOklab({ r: 255, g: 0, b: 0 });
    expect(red.L).toBeCloseTo(0.628, 2);
    expect(red.a).toBeCloseTo(0.2249, 2);
    expect(red.b).toBeCloseTo(0.1258, 2);
  });

  it('round-trips sRGB colors within 1/255', () => {
    for (const c of [
      { r: 12, g: 200, b: 99 },
      { r: 255, g: 128, b: 0 },
      { r: 1, g: 2, b: 3 },
      { r: 77, g: 77, b: 77 },
    ]) {
      const back = oklabToRgb(rgbToOklab(c));
      expect(Math.abs(back.r - c.r)).toBeLessThanOrEqual(1);
      expect(Math.abs(back.g - c.g)).toBeLessThanOrEqual(1);
      expect(Math.abs(back.b - c.b)).toBeLessThanOrEqual(1);
    }
  });

  it('computes a perceptual distance that is 0 for equal colors and symmetric', () => {
    const a = rgbToOklab({ r: 10, g: 20, b: 30 });
    const b = rgbToOklab({ r: 200, g: 20, b: 30 });
    expect(deltaE(a, a)).toBe(0);
    expect(deltaE(a, b)).toBeCloseTo(deltaE(b, a), 10);
    expect(
      deltaE(rgbToOklab({ r: 0, g: 0, b: 0 }), rgbToOklab({ r: 255, g: 255, b: 255 })),
    ).toBeCloseTo(1, 3);
  });
});

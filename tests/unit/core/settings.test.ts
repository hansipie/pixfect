import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, resetSettings, validateSettings } from '../../../src/core/settings';
import { PixfectError } from '../../../src/core/errors';

describe('ProcessingSettings', () => {
  it('has the documented defaults', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      grid: null,
      paletteMode: 'auto',
      paletteRef: 'auto',
      maxColors: 32,
      mergeThreshold: 0.04,
      edgeMargin: 0.2,
      background: 'off',
      backgroundTolerance: 0.05,
      removeStrayPixels: true,
      exportScale: 1,
    });
  });

  it('resetSettings returns a fresh copy of the defaults', () => {
    const a = resetSettings();
    expect(a).toEqual(DEFAULT_SETTINGS);
    expect(a).not.toBe(DEFAULT_SETTINGS);
  });

  it('accepts the defaults and boundary values', () => {
    expect(() => validateSettings(DEFAULT_SETTINGS)).not.toThrow();
    expect(() => validateSettings({ ...DEFAULT_SETTINGS, maxColors: 2 })).not.toThrow();
    expect(() =>
      validateSettings({ ...DEFAULT_SETTINGS, maxColors: 256, exportScale: 32 }),
    ).not.toThrow();
    expect(() =>
      validateSettings({
        ...DEFAULT_SETTINGS,
        grid: { cellWidth: 8.4, cellHeight: 8, offsetX: 0, offsetY: 7.9 },
      }),
    ).not.toThrow();
    expect(() =>
      validateSettings({ ...DEFAULT_SETTINGS, background: { pick: { r: 1, g: 2, b: 3 } } }),
    ).not.toThrow();
  });

  it.each([
    ['maxColors', 1],
    ['maxColors', 257],
    ['maxColors', 3.5],
    ['mergeThreshold', -0.01],
    ['mergeThreshold', 0.21],
    ['edgeMargin', 0.46],
    ['edgeMargin', -1],
    ['backgroundTolerance', -0.1],
    ['exportScale', 0],
    ['exportScale', 33],
    ['exportScale', 2.5],
  ])('rejects %s = %s', (field, value) => {
    expect(() => validateSettings({ ...DEFAULT_SETTINGS, [field]: value })).toThrow(PixfectError);
  });

  it('rejects out-of-range grid overrides', () => {
    const g = { cellWidth: 8, cellHeight: 8, offsetX: 0, offsetY: 0 };
    for (const bad of [
      { ...g, cellWidth: 0.5 },
      { ...g, cellHeight: 65 },
      { ...g, offsetX: 8 },
      { ...g, offsetY: -1 },
    ]) {
      expect(() => validateSettings({ ...DEFAULT_SETTINGS, grid: bad })).toThrow(PixfectError);
    }
  });

  it('rejects an invalid picked background color', () => {
    expect(() =>
      validateSettings({ ...DEFAULT_SETTINGS, background: { pick: { r: 300, g: 0, b: 0 } } }),
    ).toThrow(PixfectError);
  });
});

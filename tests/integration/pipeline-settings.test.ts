import { describe, expect, it } from 'vitest';
import { process } from '../../src/core/pipeline';
import { DEFAULT_SETTINGS, resetSettings } from '../../src/core/settings';
import { getPreset } from '../../src/core/palette/presets';
import { parsePalette } from '../../src/core/palette/io';
import { colorToKey } from '../../src/core/color/types';
import { addNoise, blur, scaleNearest, uniqueColors } from '../helpers/images';
import { creatureSprite } from '../helpers/sprites';

const degraded = addNoise(blur(scaleNearest(creatureSprite(24, 41, 7), 6.5, 1)), 4, 9);

describe('process() with user settings', () => {
  it('maps every output color into a preset palette', () => {
    const pico = getPreset('pico-8');
    const { result } = process(
      degraded,
      { ...DEFAULT_SETTINGS, paletteMode: 'preset', paletteRef: pico.id },
      { palette: pico },
    );
    const allowed = new Set(pico.colors.map(colorToKey));
    for (const c of uniqueColors(result.pixels)) expect(allowed.has(c)).toBe(true);
    expect(result.palette.id).toBe('preset:pico-8');
  });

  it('maps into an imported palette', () => {
    const p = parsePalette('two.hex', new TextEncoder().encode('000000\nffffff\n'));
    const { result } = process(
      degraded,
      { ...DEFAULT_SETTINGS, paletteMode: 'imported', paletteRef: p.id },
      { palette: p },
    );
    for (const c of uniqueColors(result.pixels)) expect([0x000000, 0xffffff]).toContain(c);
  });

  it('honours maxColors', () => {
    const { result } = process(degraded, { ...DEFAULT_SETTINGS, maxColors: 3 });
    expect(uniqueColors(result.pixels).size).toBeLessThanOrEqual(3);
  });

  it('removes the background in auto mode with binary alpha', () => {
    const { result } = process(degraded, { ...DEFAULT_SETTINGS, background: 'auto' });
    expect(result.stats.transparentCount).toBeGreaterThan(0);
    expect(result.pixels.data[3]).toBe(0); // the top-left corner is background
    for (let i = 3; i < result.pixels.data.length; i += 4)
      expect([0, 255]).toContain(result.pixels.data[i]);
  });

  it('uses the manual grid and returns to the detected grid after reset', () => {
    const manual = process(degraded, {
      ...DEFAULT_SETTINGS,
      grid: { cellWidth: 13, cellHeight: 13, offsetX: 1, offsetY: 1 },
    });
    expect(manual.result.grid.source).toBe('manual');
    const reset = process(degraded, resetSettings(), { cache: manual.cache });
    expect(reset.result.grid.source).toBe('auto');
    expect(reset.result.grid.logicalWidth).toBe(24);
  });

  it('falls back to the auto palette when a preset mode has no palette', () => {
    const { result } = process(degraded, {
      ...DEFAULT_SETTINGS,
      paletteMode: 'preset',
      paletteRef: 'preset:pico-8',
    });
    expect(result.palette.kind).toBe('auto');
  });
});

import { describe, expect, it } from 'vitest';
import { getPreset, PRESET_IDS } from '../../../../src/core/palette/presets';
import { PixfectError } from '../../../../src/core/errors';
import { colorToKey } from '../../../../src/core/color/types';

describe('preset palettes', () => {
  it('lists the bundled presets', () => {
    expect(PRESET_IDS).toEqual(['pico-8', 'db16', 'db32', 'endesga-32', 'game-boy', '1-bit']);
  });

  it.each([
    ['pico-8', 16],
    ['db16', 16],
    ['db32', 32],
    ['endesga-32', 32],
    ['game-boy', 4],
    ['1-bit', 2],
  ])('%s has %s unique colors and is locked', (id, n) => {
    const p = getPreset(id);
    expect(p.colors.length).toBe(n);
    expect(new Set(p.colors.map(colorToKey)).size).toBe(n);
    expect(p).toMatchObject({ id: `preset:${id}`, kind: 'preset', locked: true });
  });

  it('contains the canonical PICO-8 colors', () => {
    const keys = getPreset('pico-8').colors.map(colorToKey);
    expect(keys[0]).toBe(0x000000);
    expect(keys).toContain(0xff004d);
    expect(keys).toContain(0x29adff);
  });

  it('throws for unknown presets', () => {
    expect(() => getPreset('nope')).toThrow(PixfectError);
  });
});

import { describe, expect, it } from 'vitest';
import { colorToHex, type Color } from '../../../../src/core/color/types';
import { sortPaletteColors } from '../../../../src/core/palette/order';

const hex = (h: string): Color => ({
  r: parseInt(h.slice(0, 2), 16),
  g: parseInt(h.slice(2, 4), 16),
  b: parseInt(h.slice(4, 6), 16),
});
const sorted = (list: string[]) => sortPaletteColors(list.map(hex)).map(colorToHex);

describe('sortPaletteColors', () => {
  it('puts neutrals first, from black to white', () => {
    expect(sorted(['ffffff', 'ff0000', '000000', '808080'])).toEqual([
      '000000',
      '808080',
      'ffffff',
      'ff0000',
    ]);
  });

  it('orders hues around the color wheel: red, yellow, green, blue, purple', () => {
    expect(sorted(['8020c0', '2040e0', 'e02020', '20c040', 'f0e020'])).toEqual([
      'e02020',
      'f0e020',
      '20c040',
      '2040e0',
      '8020c0',
    ]);
  });

  it('groups shades of one hue as a dark-to-light ramp', () => {
    expect(sorted(['60e060', '106010', '20a020'])).toEqual(['106010', '20a020', '60e060']);
  });

  it('is deterministic and keeps every color exactly once', () => {
    const input = ['3a2340', 'ff9f1c', 'f26b0f', '4b4e9a', 'f3e6c8', 'b8a7b8', '000000'];
    const a = sorted(input);
    expect(sorted([...input].reverse())).toEqual(a);
    expect([...a].sort()).toEqual([...input].sort());
  });

  it('does not mutate its input', () => {
    const input = [hex('ffffff'), hex('000000')];
    sortPaletteColors(input);
    expect(input.map(colorToHex)).toEqual(['ffffff', '000000']);
  });
});

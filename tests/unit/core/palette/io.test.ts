import { describe, expect, it } from 'vitest';
import { parsePalette, serializePalette } from '../../../../src/core/palette/io';
import { editPaletteColor } from '../../../../src/core/palette/edit';
import { PixfectError } from '../../../../src/core/errors';
import { colorToKey } from '../../../../src/core/color/types';
import type { Palette } from '../../../../src/core/types';
import { fromRows } from '../../../helpers/images';

const text = (s: string) => new TextEncoder().encode(s);
const keys = (p: Palette) => p.colors.map(colorToKey);

describe('parsePalette', () => {
  it('reads .hex files (Lospec style), ignoring blanks, comments, case and #', () => {
    const p = parsePalette('cool.hex', text('ff0000\n#00FF00\n\n; comment\n0000ff\r\n'));
    expect(keys(p)).toEqual([0xff0000, 0x00ff00, 0x0000ff]);
    expect(p).toMatchObject({
      id: 'imported:cool.hex',
      name: 'COOL',
      kind: 'imported',
      locked: true,
    });
  });

  it('reads GIMP .gpl files with name and comments', () => {
    const gpl =
      'GIMP Palette\nName: Sunset\nColumns: 4\n#\n255   0   0\tRed\n  0 255   0 Green\n# x\n';
    const p = parsePalette('s.gpl', text(gpl));
    expect(keys(p)).toEqual([0xff0000, 0x00ff00]);
    expect(p.name).toBe('SUNSET');
  });

  it('reads palette images in scan order, skipping transparency and repeats', () => {
    const img = fromRows([
      [0x112233, 0x445566, null],
      [0x445566, 0x778899, 0x112233],
    ]);
    expect(keys(parsePalette('p.png', img))).toEqual([0x112233, 0x445566, 0x778899]);
  });

  it('removes duplicate colors', () => {
    expect(keys(parsePalette('d.hex', text('ff0000\nff0000\n00ff00\n')))).toEqual([
      0xff0000, 0x00ff00,
    ]);
  });

  it.each([
    ['bad.hex', 'zzzzzz\n'],
    ['short.hex', 'fff\n'],
    ['empty.hex', '\n\n'],
    ['nohdr.gpl', '255 0 0 Red\n'],
    ['range.gpl', 'GIMP Palette\n300 0 0\n'],
    ['x.txt', 'ff0000\n'],
  ])('rejects %s', (name, content) => {
    expect(() => parsePalette(name, text(content))).toThrow(PixfectError);
  });

  it('rejects palettes with more than 256 colors', () => {
    const lines = Array.from({ length: 257 }, (_, i) => i.toString(16).padStart(6, '0')).join('\n');
    expect(() => parsePalette('big.hex', text(lines))).toThrow(PixfectError);
  });

  it('requires an image for .png palettes', () => {
    expect(() => parsePalette('p.png', text('ff0000'))).toThrow(PixfectError);
  });
});

describe('serializePalette', () => {
  const palette = parsePalette('rt.hex', text('ff0000\n00ff00\n0000ff\n'));

  it.each(['hex', 'gpl', 'png'] as const)('round-trips through %s', (format) => {
    const out = serializePalette(palette, format);
    const back = parsePalette(`rt.${format}`, out);
    expect(keys(back)).toEqual(keys(palette));
  });

  it('writes a strip image for png', () => {
    const out = serializePalette(palette, 'png');
    expect(out).toMatchObject({ width: 3, height: 1 });
  });
});

describe('editPaletteColor', () => {
  it('returns an unlocked imported copy with the color changed', () => {
    const locked = parsePalette('l.hex', text('ff0000\n00ff00\n'));
    const edited = editPaletteColor(locked, 1, { r: 1, g: 2, b: 3 });
    expect(edited).not.toBe(locked);
    expect(keys(locked)).toEqual([0xff0000, 0x00ff00]);
    expect(keys(edited)).toEqual([0xff0000, 0x010203]);
    expect(edited).toMatchObject({ kind: 'imported', locked: false, id: 'imported:edited' });
    expect(edited.matchColors?.map(colorToKey)).toEqual([0xff0000, 0x00ff00]);
  });

  it('rejects an out-of-range index', () => {
    const p = parsePalette('l.hex', text('ff0000\n'));
    expect(() => editPaletteColor(p, 3, { r: 0, g: 0, b: 0 })).toThrow(PixfectError);
  });
});

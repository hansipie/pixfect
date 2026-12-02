/** Palette files (FR-009/FR-019): .hex (one RRGGBB per line), GIMP .gpl, and palette images (.png). */
import { PixfectError } from '../errors';
import { colorToHex, colorToKey, keyToColor, type Color } from '../color/types';
import { createImage, type RgbaImage } from '../image';
import type { Palette } from '../types';

export type PaletteFormat = 'hex' | 'gpl' | 'png';
export const MAX_PALETTE_COLORS = 256;

function fail(message: string): never {
  throw new PixfectError('invalid-palette', message);
}

function extension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot < 0 ? '' : fileName.slice(dot + 1).toLowerCase();
}

function displayName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? fileName;
  const dot = base.lastIndexOf('.');
  return (dot > 0 ? base.slice(0, dot) : base).toUpperCase();
}

function finish(fileName: string, name: string, colors: Color[]): Palette {
  const seen = new Set<number>();
  const unique = colors.filter((c) => {
    const k = colorToKey(c);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (unique.length === 0) fail('PALETTE HAS NO COLORS');
  if (unique.length > MAX_PALETTE_COLORS) fail('PALETTE HAS MORE THAN 256 COLORS');
  return {
    id: `imported:${fileName}`,
    name,
    kind: 'imported',
    colors: unique,
    maxColors: unique.length,
    locked: true,
  };
}

function lines(bytes: Uint8Array): string[] {
  return new TextDecoder().decode(bytes).split(/\r?\n/);
}

function parseHex(fileName: string, bytes: Uint8Array): Palette {
  const colors: Color[] = [];
  for (const raw of lines(bytes)) {
    const line = raw.trim();
    if (!line || line.startsWith(';') || line.startsWith('//')) continue;
    const m = /^#?([0-9a-fA-F]{6})$/.exec(line);
    if (!m?.[1]) fail(`INVALID COLOR "${line.slice(0, 12).toUpperCase()}"`);
    colors.push(keyToColor(parseInt(m[1], 16)));
  }
  return finish(fileName, displayName(fileName), colors);
}

function parseGpl(fileName: string, bytes: Uint8Array): Palette {
  const all = lines(bytes);
  if (all[0]?.trim() !== 'GIMP Palette') fail('NOT A GIMP PALETTE');
  let name = displayName(fileName);
  const colors: Color[] = [];
  for (const raw of all.slice(1)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('Columns:')) continue;
    if (line.startsWith('Name:')) {
      name = line.slice(5).trim().toUpperCase() || name;
      continue;
    }
    const m = /^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})/.exec(line);
    if (!m) fail(`INVALID LINE "${line.slice(0, 12).toUpperCase()}"`);
    const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (r > 255 || g > 255 || b > 255) fail('COLOR VALUE ABOVE 255');
    colors.push({ r, g, b });
  }
  return finish(fileName, name, colors);
}

function parseImage(fileName: string, img: RgbaImage): Palette {
  const colors: Color[] = [];
  for (let i = 0; i < img.width * img.height; i++) {
    const o = i * 4;
    if ((img.data[o + 3] ?? 0) < 128) continue;
    colors.push({ r: img.data[o] ?? 0, g: img.data[o + 1] ?? 0, b: img.data[o + 2] ?? 0 });
  }
  return finish(fileName, displayName(fileName), colors);
}

/** `.png` palettes must be decoded by the caller (the core does no image decoding). */
export function parsePalette(fileName: string, content: Uint8Array | RgbaImage): Palette {
  const ext = extension(fileName);
  if (ext === 'png') {
    if (content instanceof Uint8Array) fail('PALETTE IMAGE MUST BE DECODED');
    return parseImage(fileName, content);
  }
  if (!(content instanceof Uint8Array)) fail('UNEXPECTED PALETTE DATA');
  if (ext === 'hex') return parseHex(fileName, content);
  if (ext === 'gpl') return parseGpl(fileName, content);
  return fail('UNSUPPORTED PALETTE FILE - USE .HEX, .GPL OR .PNG');
}

export function serializePalette(p: Palette, format: 'hex' | 'gpl'): Uint8Array;
export function serializePalette(p: Palette, format: 'png'): RgbaImage;
export function serializePalette(p: Palette, format: PaletteFormat): Uint8Array | RgbaImage;
export function serializePalette(p: Palette, format: PaletteFormat): Uint8Array | RgbaImage {
  if (format === 'png') {
    const img = createImage(p.colors.length, 1);
    p.colors.forEach((c, i) => img.data.set([c.r, c.g, c.b, 255], i * 4));
    return img;
  }
  if (format === 'hex') return new TextEncoder().encode(p.colors.map(colorToHex).join('\n') + '\n');
  const body = p.colors.map(
    (c) =>
      `${String(c.r).padStart(3)} ${String(c.g).padStart(3)} ${String(c.b).padStart(3)}\t${colorToHex(c)}`,
  );
  return new TextEncoder().encode(
    ['GIMP Palette', `Name: ${p.name}`, 'Columns: 8', '#', ...body, ''].join('\n'),
  );
}

/** Detects the image format and whether it is animated, from the file header only (research.md R9). */
export type SniffedFormat = 'png' | 'jpeg' | 'webp' | 'gif' | 'unknown';

export interface SniffResult {
  format: SniffedFormat;
  animated: boolean;
}

const UNKNOWN: SniffResult = { format: 'unknown', animated: false };

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let s = '';
  for (let i = start; i < start + length && i < bytes.length; i++)
    s += String.fromCharCode(bytes[i] ?? 0);
  return s;
}

function readU32BE(b: Uint8Array, i: number): number {
  return (
    (((b[i] ?? 0) << 24) | ((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0)) >>> 0
  );
}

function readU32LE(b: Uint8Array, i: number): number {
  return (
    ((b[i] ?? 0) | ((b[i + 1] ?? 0) << 8) | ((b[i + 2] ?? 0) << 16) | ((b[i + 3] ?? 0) << 24)) >>> 0
  );
}

function sniffPng(b: Uint8Array): SniffResult {
  let i = 8;
  while (i + 8 <= b.length) {
    const len = readU32BE(b, i);
    const type = ascii(b, i + 4, 4);
    if (type === 'acTL') return { format: 'png', animated: true };
    if (type === 'IDAT' || type === 'IEND') break;
    i += 12 + len;
  }
  return { format: 'png', animated: false };
}

function sniffWebp(b: Uint8Array): SniffResult {
  let i = 12;
  while (i + 8 <= b.length) {
    const type = ascii(b, i, 4);
    const len = readU32LE(b, i + 4);
    if (type === 'ANIM' || type === 'ANMF') return { format: 'webp', animated: true };
    if (type === 'VP8X' && ((b[i + 8] ?? 0) & 0x02) !== 0)
      return { format: 'webp', animated: true };
    i += 8 + len + (len % 2);
  }
  return { format: 'webp', animated: false };
}

function skipSubBlocks(b: Uint8Array, i: number): number {
  while (i < b.length) {
    const size = b[i] ?? 0;
    i += 1;
    if (size === 0) return i;
    i += size;
  }
  return i;
}

function sniffGif(b: Uint8Array): SniffResult {
  const flags = b[10] ?? 0;
  let i = 13;
  if (flags & 0x80) i += 3 * 2 ** ((flags & 0x07) + 1);
  let frames = 0;
  while (i < b.length) {
    const marker = b[i];
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      i = skipSubBlocks(b, i + 2);
    } else if (marker === 0x2c) {
      frames++;
      if (frames > 1) return { format: 'gif', animated: true };
      const local = b[i + 9] ?? 0;
      i += 10;
      if (local & 0x80) i += 3 * 2 ** ((local & 0x07) + 1);
      i = skipSubBlocks(b, i + 1);
    } else {
      break;
    }
  }
  return { format: 'gif', animated: false };
}

export function sniffFormat(bytes: Uint8Array): SniffResult {
  if (
    bytes.length >= 8 &&
    readU32BE(bytes, 0) === 0x89504e47 &&
    readU32BE(bytes, 4) === 0x0d0a1a0a
  ) {
    return sniffPng(bytes);
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { format: 'jpeg', animated: false };
  }
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    return sniffWebp(bytes);
  }
  if (bytes.length >= 6 && (ascii(bytes, 0, 6) === 'GIF87a' || ascii(bytes, 0, 6) === 'GIF89a')) {
    return sniffGif(bytes);
  }
  return UNKNOWN;
}

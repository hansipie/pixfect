import { describe, expect, it } from 'vitest';
import { sniffFormat } from '../../../../src/core/input/sniff';
import { validateInput, MAX_BYTES } from '../../../../src/core/input/validate';

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const u32 = (n: number) => [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
const le32 = (n: number) => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
const chunk = (type: string, len: number) => [
  ...u32(len),
  ...ascii(type),
  ...new Array(len).fill(0),
  0,
  0,
  0,
  0,
];

function png(extra: number[][] = []): Uint8Array {
  return new Uint8Array([
    ...PNG_SIG,
    ...chunk('IHDR', 13),
    ...extra.flat(),
    ...chunk('IDAT', 4),
    ...chunk('IEND', 0),
  ]);
}

function webp(chunks: number[][]): Uint8Array {
  const body = [...ascii('WEBP'), ...chunks.flat()];
  return new Uint8Array([...ascii('RIFF'), ...le32(body.length), ...body]);
}

function gif(frames: number): Uint8Array {
  const out = [...ascii('GIF89a'), 1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255];
  for (let i = 0; i < frames; i++) {
    out.push(0x21, 0xf9, 4, 0, 0, 0, 0, 0); // graphic control extension
    out.push(0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0); // image descriptor
    out.push(2, 2, 0x4c, 0x01, 0); // LZW min size, one sub-block, terminator
  }
  out.push(0x3b);
  return new Uint8Array(out);
}

describe('sniffFormat', () => {
  it('detects a still PNG', () => {
    expect(sniffFormat(png())).toEqual({ format: 'png', animated: false });
  });
  it('detects an animated PNG (acTL chunk)', () => {
    expect(sniffFormat(png([chunk('acTL', 8)]))).toEqual({ format: 'png', animated: true });
  });
  it('detects JPEG', () => {
    expect(sniffFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toEqual({
      format: 'jpeg',
      animated: false,
    });
  });
  it('detects a still WebP', () => {
    expect(sniffFormat(webp([[...ascii('VP8 '), ...le32(2), 0, 0]]))).toEqual({
      format: 'webp',
      animated: false,
    });
  });
  it('detects an animated WebP (ANIM chunk)', () => {
    const vp8x = [...ascii('VP8X'), ...le32(10), 0x02, ...new Array(9).fill(0)];
    const anim = [...ascii('ANIM'), ...le32(6), ...new Array(6).fill(0)];
    expect(sniffFormat(webp([vp8x, anim]))).toEqual({ format: 'webp', animated: true });
  });
  it('detects GIF frame count', () => {
    expect(sniffFormat(gif(1))).toEqual({ format: 'gif', animated: false });
    expect(sniffFormat(gif(3))).toEqual({ format: 'gif', animated: true });
  });
  it('returns unknown for other content', () => {
    expect(sniffFormat(new Uint8Array(ascii('hello world')))).toEqual({
      format: 'unknown',
      animated: false,
    });
    expect(sniffFormat(new Uint8Array([]))).toEqual({ format: 'unknown', animated: false });
  });
});

describe('validateInput', () => {
  const ok = { byteSize: 1000, width: 64, height: 64, format: 'png' as const, animated: false };
  it('accepts supported still images within limits', () => {
    expect(validateInput(ok)).toEqual({ ok: true });
    expect(validateInput({ ...ok, format: 'jpeg' })).toEqual({ ok: true });
    expect(validateInput({ ...ok, format: 'webp', width: 4096, height: 4096 })).toEqual({
      ok: true,
    });
  });
  it('rejects animated files with a set hint', () => {
    const r = validateInput({ ...ok, format: 'gif', animated: true });
    expect(r).toMatchObject({ ok: false, reason: 'animated' });
    if (!r.ok) expect(r.message).toMatch(/SET/);
  });
  it('rejects unsupported formats', () => {
    expect(validateInput({ ...ok, format: 'gif' })).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    expect(validateInput({ ...ok, format: 'unknown' })).toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
  });
  it('rejects oversized files', () => {
    expect(validateInput({ ...ok, byteSize: MAX_BYTES + 1 })).toMatchObject({
      ok: false,
      reason: 'too-large',
    });
    expect(validateInput({ ...ok, width: 4097 })).toMatchObject({ ok: false, reason: 'too-large' });
  });
  it('rejects zero-sized images as corrupt', () => {
    expect(validateInput({ ...ok, width: 0 })).toMatchObject({ ok: false, reason: 'corrupt' });
  });
});

/** Nearest-neighbor integer upscale (FR-018): every pixel becomes an N×N block, never blended. */
import { PixfectError } from '../errors';
import { createImage, MAX_DIMENSION, type RgbaImage } from '../image';

export function upscale(img: RgbaImage, factor: number): RgbaImage {
  if (!Number.isInteger(factor) || factor < 1 || factor > 32) {
    throw new PixfectError('invalid-parameter', 'EXPORT SCALE MUST BE 1-32');
  }
  const w = img.width * factor;
  const h = img.height * factor;
  if (w > MAX_DIMENSION || h > MAX_DIMENSION) {
    throw new PixfectError('too-large', `EXPORT TOO LARGE - MAX ${MAX_DIMENSION}X${MAX_DIMENSION}`);
  }
  const src = new Uint32Array(img.data.buffer, img.data.byteOffset, img.width * img.height);
  const out = createImage(w, h);
  const dst = new Uint32Array(out.data.buffer);
  for (let y = 0; y < h; y++) {
    const sy = Math.floor(y / factor) * img.width;
    const row = y * w;
    for (let x = 0; x < w; x++) dst[row + x] = src[sy + Math.floor(x / factor)] ?? 0;
  }
  return out;
}

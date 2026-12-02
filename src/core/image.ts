/** Raw RGBA image value type shared by every pipeline stage. */
import { PixfectError } from './errors';

export const MAX_DIMENSION = 4096;

export interface RgbaImage {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

export type Rgba = [number, number, number, number];

function validDimension(n: number): boolean {
  return Number.isInteger(n) && n >= 1 && n <= MAX_DIMENSION;
}

/** Creates an image (transparent if no data is given), enforcing RgbaImage.width/height/data rules. */
export function createImage(width: number, height: number, data?: Uint8ClampedArray): RgbaImage {
  if (!validDimension(width) || !validDimension(height)) {
    throw new PixfectError(
      width > MAX_DIMENSION || height > MAX_DIMENSION ? 'too-large' : 'invalid-parameter',
      `INVALID IMAGE SIZE ${width}X${height}`,
    );
  }
  const expected = width * height * 4;
  if (data && data.length !== expected) {
    throw new PixfectError('corrupt', 'IMAGE DATA SIZE MISMATCH');
  }
  return { width, height, data: data ?? new Uint8ClampedArray(expected) };
}

export function assertImage(img: RgbaImage): void {
  createImage(img.width, img.height, img.data);
}

export function getPixel(img: RgbaImage, x: number, y: number): Rgba {
  const i = (y * img.width + x) * 4;
  const d = img.data;
  return [d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0, d[i + 3] ?? 0];
}

export function setPixel(img: RgbaImage, x: number, y: number, rgba: Readonly<Rgba>): void {
  img.data.set(rgba, (y * img.width + x) * 4);
}

export function cloneImage(img: RgbaImage): RgbaImage {
  return { width: img.width, height: img.height, data: new Uint8ClampedArray(img.data) };
}

/** Packs RGB into a 24-bit integer key (alpha excluded). */
export function packRgb(r: number, g: number, b: number): number {
  return (r << 16) | (g << 8) | b;
}

export function rgbAt(img: RgbaImage, index: number): number {
  const d = img.data;
  const i = index * 4;
  return packRgb(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0);
}

export function alphaAt(img: RgbaImage, index: number): number {
  return img.data[index * 4 + 3] ?? 0;
}

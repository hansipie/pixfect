/** Node-only PNG/JPEG helpers for fixtures and benchmarks (tests never touch the app codecs). */
import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';
import { createImage, type RgbaImage } from '../../src/core/image';

export function encodePngNode(img: RgbaImage): Buffer {
  const png = new PNG({ width: img.width, height: img.height });
  png.data = Buffer.from(img.data);
  return PNG.sync.write(png);
}

export function decodePngNode(buf: Buffer): RgbaImage {
  const png = PNG.sync.read(buf);
  return createImage(png.width, png.height, new Uint8ClampedArray(png.data));
}

export function encodeJpegNode(img: RgbaImage, quality: number): Buffer {
  return jpeg.encode({ width: img.width, height: img.height, data: Buffer.from(img.data) }, quality)
    .data;
}

export function decodeJpegNode(buf: Buffer): RgbaImage {
  const out = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true });
  return createImage(out.width, out.height, new Uint8ClampedArray(out.data));
}

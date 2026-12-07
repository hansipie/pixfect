/** Decodes PNG and JPEG files in Node, where the browser codecs used by the app do not exist. */
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { PixfectError } from '../core/errors';
import { createImage, type RgbaImage } from '../core/image';
import { sniffFormat } from '../core/input/sniff';
import { validateInput } from '../core/input/validate';

export function decodeImage(bytes: Buffer): RgbaImage {
  const { format, animated } = sniffFormat(bytes);
  const check = (width: number, height: number) => {
    const result = validateInput({ byteSize: bytes.length, width, height, format, animated });
    if (!result.ok) throw new PixfectError(result.reason, result.message);
  };
  // Format and file size can be refused before decoding; the real dimensions are checked after.
  check(1, 1);
  if (format === 'webp')
    throw new PixfectError('unsupported', 'WEBP IS NOT SUPPORTED BY THE SCAN - OPEN IT IN THE APP');
  const raw =
    format === 'png'
      ? PNG.sync.read(bytes)
      : jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true });
  check(raw.width, raw.height);
  return createImage(raw.width, raw.height, new Uint8ClampedArray(raw.data));
}

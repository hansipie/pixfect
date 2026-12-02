/** Decodes file bytes to RgbaImage and encodes RgbaImage to PNG, using browser APIs (no color management). */
import { createImage, MAX_DIMENSION, type RgbaImage } from '../../core/image';
import { PixfectError } from '../../core/errors';

export async function decodeImage(bytes: Uint8Array): Promise<RgbaImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes as BlobPart]), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
    });
  } catch {
    throw new PixfectError('corrupt');
  }
  try {
    if (bitmap.width > MAX_DIMENSION || bitmap.height > MAX_DIMENSION) {
      throw new PixfectError('too-large', 'IMAGE TOO LARGE - MAX 4096X4096');
    }
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new PixfectError('corrupt');
    ctx.drawImage(bitmap, 0, 0);
    const data = ctx.getImageData(0, 0, bitmap.width, bitmap.height, { colorSpace: 'srgb' }).data;
    return createImage(bitmap.width, bitmap.height, new Uint8ClampedArray(data));
  } finally {
    bitmap.close();
  }
}

export async function encodePng(img: RgbaImage): Promise<Uint8Array> {
  const canvas = new OffscreenCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PixfectError('corrupt', 'COULD NOT ENCODE PNG');
  ctx.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer());
}

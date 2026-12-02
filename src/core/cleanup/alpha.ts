/** Binary transparency (FR-012): alpha ≥ 128 → 255, otherwise a fully transparent black pixel. */
import { createImage, type RgbaImage } from '../image';

export function binarizeAlpha(img: RgbaImage): RgbaImage {
  const out = createImage(img.width, img.height, new Uint8ClampedArray(img.data));
  const d = out.data;
  for (let i = 0; i < d.length; i += 4) {
    if ((d[i + 3] ?? 0) >= 128) d[i + 3] = 255;
    else d.fill(0, i, i + 4);
  }
  return out;
}

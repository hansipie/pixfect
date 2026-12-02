/** Maps every opaque pixel to the nearest palette color in Oklab; alpha becomes 0 or 255. */
import { createOklabCache, deltaE } from '../color/oklab';
import { colorToKey } from '../color/types';
import { createImage, type RgbaImage } from '../image';
import type { Palette } from '../types';

export function mapToPalette(img: RgbaImage, palette: Palette): RgbaImage {
  const lab = createOklabCache();
  // Match against matchColors when present (edited palettes), output the corresponding color.
  const match =
    palette.matchColors?.length === palette.colors.length ? palette.matchColors : palette.colors;
  const pal = palette.colors.map((c, i) => {
    const m = colorToKey(match[i] ?? c);
    return { key: colorToKey(c), lab: lab(m) };
  });
  const memo = new Map<number, number>();
  const out = createImage(img.width, img.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if ((d[i + 3] ?? 0) < 128 || pal.length === 0) continue;
    const key = ((d[i] ?? 0) << 16) | ((d[i + 1] ?? 0) << 8) | (d[i + 2] ?? 0);
    let mapped = memo.get(key);
    if (mapped === undefined) {
      const l = lab(key);
      let bestD = Infinity;
      mapped = pal[0]?.key ?? 0;
      for (const p of pal) {
        const dist = deltaE(l, p.lab);
        if (dist < bestD) {
          bestD = dist;
          mapped = p.key;
        }
      }
      memo.set(key, mapped);
    }
    out.data[i] = (mapped >> 16) & 255;
    out.data[i + 1] = (mapped >> 8) & 255;
    out.data[i + 2] = mapped & 255;
    out.data[i + 3] = 255;
  }
  return out;
}

import { createImage, type RgbaImage } from '../../src/core/image';

/** Builds an image from a 2-D array of 0xRRGGBB values (alpha 255), or null for transparent. */
export function fromRows(rows: ReadonlyArray<ReadonlyArray<number | null>>): RgbaImage {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const data = new Uint8ClampedArray(width * height * 4);
  rows.forEach((row, y) =>
    row.forEach((value, x) => {
      const i = (y * width + x) * 4;
      if (value === null) return;
      data[i] = (value >> 16) & 0xff;
      data[i + 1] = (value >> 8) & 0xff;
      data[i + 2] = value & 0xff;
      data[i + 3] = 255;
    }),
  );
  return createImage(width, height, data);
}

/** Reads an image back into 0xRRGGBB rows (null for alpha 0). */
export function toRows(img: RgbaImage): Array<Array<number | null>> {
  const rows: Array<Array<number | null>> = [];
  for (let y = 0; y < img.height; y++) {
    const row: Array<number | null> = [];
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4;
      row.push(
        img.data[i + 3] === 0
          ? null
          : ((img.data[i] ?? 0) << 16) | ((img.data[i + 1] ?? 0) << 8) | (img.data[i + 2] ?? 0),
      );
    }
    rows.push(row);
  }
  return rows;
}

/** Nearest-neighbour upscale by a possibly non-integer factor, with an optional offset. */
export function scaleNearest(img: RgbaImage, factor: number, offset = 0): RgbaImage {
  const w = Math.floor(img.width * factor + offset);
  const h = Math.floor(img.height * factor + offset);
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(img.height - 1, Math.max(0, Math.floor((y - offset) / factor)));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(img.width - 1, Math.max(0, Math.floor((x - offset) / factor)));
      const si = (sy * img.width + sx) * 4;
      out.set(img.data.subarray(si, si + 4), (y * w + x) * 4);
    }
  }
  return createImage(w, h, out);
}

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random sprite with a small palette, blocky enough to look like pixel art. */
export function randomSprite(width: number, height: number, seed: number, colors = 6): RgbaImage {
  const r = rng(seed);
  const palette = Array.from({ length: colors }, () => Math.floor(r() * 0xffffff));
  const rows = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => palette[Math.floor(r() * colors)] ?? 0),
  );
  return fromRows(rows);
}

/** Adds uniform noise of +/- amount to every RGB channel. */
export function addNoise(img: RgbaImage, amount: number, seed: number): RgbaImage {
  const r = rng(seed);
  const data = new Uint8ClampedArray(img.data);
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++)
      data[i + c] = (data[i + c] ?? 0) + Math.round((r() * 2 - 1) * amount);
  }
  return createImage(img.width, img.height, data);
}

/** 3x3 box blur on RGB (alpha untouched), applied `passes` times. */
export function blur(img: RgbaImage, passes = 1): RgbaImage {
  let src = img.data;
  const { width: w, height: h } = img;
  for (let p = 0; p < passes; p++) {
    const out = new Uint8ClampedArray(src);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        for (let c = 0; c < 3; c++) {
          let sum = 0;
          let n = 0;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const xx = x + dx;
              const yy = y + dy;
              if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
              sum += src[(yy * w + xx) * 4 + c] ?? 0;
              n++;
            }
          out[(y * w + x) * 4 + c] = Math.round(sum / n);
        }
    src = out;
  }
  return createImage(w, h, src);
}

export function uniqueColors(img: RgbaImage): Set<number> {
  const set = new Set<number>();
  for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] === 0) continue;
    set.add(((img.data[i] ?? 0) << 16) | ((img.data[i + 1] ?? 0) << 8) | (img.data[i + 2] ?? 0));
  }
  return set;
}

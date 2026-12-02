/**
 * Writes the hand-checked sample inputs used by quickstart.md and the E2E suite into
 * tests/fixtures/samples/. Everything is generated from self-authored procedural sprites.
 * Usage: npx tsx scripts/make-samples.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { creatureSprite } from '../tests/helpers/sprites';
import { addNoise, blur, rng, scaleNearest } from '../tests/helpers/images';
import { encodeJpegNode, encodePngNode } from '../tests/helpers/png';
import { createImage, type RgbaImage } from '../src/core/image';

const OUT = join(__dirname, '..', 'tests', 'fixtures', 'samples');
mkdirSync(join(OUT, 'frames'), { recursive: true });

function withBackground(img: RgbaImage, bg: [number, number, number]): RgbaImage {
  // Replace the sprite's own background color (top-left pixel) by `bg`.
  const d = new Uint8ClampedArray(img.data);
  const ref = [d[0], d[1], d[2]];
  for (let i = 0; i < d.length; i += 4)
    if (d[i] === ref[0] && d[i + 1] === ref[1] && d[i + 2] === ref[2]) d.set(bg, i);
  return createImage(img.width, img.height, d);
}

function tinted(img: RgbaImage, dr: number, dg: number, db: number): RgbaImage {
  const d = new Uint8ClampedArray(img.data);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = (d[i] ?? 0) + dr;
    d[i + 1] = (d[i + 1] ?? 0) + dg;
    d[i + 2] = (d[i + 2] ?? 0) + db;
  }
  return createImage(img.width, img.height, d);
}

// V1/V2: an "AI-generated" knight: 32x32 sprite, ×8.6 upscale with offset, blur and noise.
const knight = creatureSprite(32, 4242, 7);
writeFileSync(join(OUT, 'ai-knight-clean.png'), encodePngNode(knight));
writeFileSync(
  join(OUT, 'ai-knight.png'),
  encodePngNode(addNoise(blur(scaleNearest(knight, 8.6, 3)), 5, 1)),
);

// V3: clean pixel art at native size and ×4.
const clean = creatureSprite(16, 77, 5);
writeFileSync(join(OUT, 'clean-16x16.png'), encodePngNode(clean));
writeFileSync(join(OUT, 'clean-16x16-x4.png'), encodePngNode(scaleNearest(clean, 4)));

// V5: slime on a white background, JPEG.
const slime = withBackground(creatureSprite(24, 555, 5), [255, 255, 255]);
writeFileSync(
  join(OUT, 'ai-slime-whitebg.jpg'),
  encodeJpegNode(blur(scaleNearest(slime, 10.3, 2)), 80),
);

// V6: a "photo" without any pixel grid.
const r = rng(99);
const photo = createImage(320, 240);
for (let y = 0; y < 240; y++)
  for (let x = 0; x < 320; x++) {
    const v = 128 + 70 * Math.sin(x / 23) * Math.cos(y / 31);
    photo.data.set(
      [v + r() * 30, v * 0.8 + (x % 40), 200 - v / 2 + r() * 30, 255],
      (y * 320 + x) * 4,
    );
  }
writeFileSync(join(OUT, 'photo.jpg'), encodeJpegNode(photo, 85));

// V7: rejections — animated GIF (2 frames of 1x1), oversized PNG, and a text file named .png.
const frame = [0x21, 0xf9, 4, 0, 10, 0, 0, 0, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 0x01, 0];
const gif = [
  ...Buffer.from('GIF89a'),
  1,
  0,
  1,
  0,
  0x80,
  0,
  0,
  0,
  0,
  0,
  255,
  255,
  255,
  ...frame,
  ...frame,
  0x3b,
];
writeFileSync(join(OUT, 'animated.gif'), Buffer.from(gif));
const big = new PNG({ width: 5000, height: 5000 });
big.data.fill(200);
writeFileSync(join(OUT, 'oversized.png'), PNG.sync.write(big, { deflateLevel: 9 }));
writeFileSync(join(OUT, 'corrupt.png'), 'this is not an image\n');

// V8: five frames of one character with slightly different tints (an AI "set").
const hero = creatureSprite(24, 31337, 6);
for (let i = 0; i < 5; i++) {
  const t = tinted(hero, (i - 2) * 4, (2 - i) * 3, i * 2);
  writeFileSync(
    join(OUT, 'frames', `frame-${i + 1}.png`),
    encodePngNode(addNoise(blur(scaleNearest(t, 7.2, 1)), 4, 50 + i)),
  );
}

console.log(`pixfect samples written to ${OUT}`);

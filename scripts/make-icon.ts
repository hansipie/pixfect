/** Generates build/icon.png (512×512): an orange pixel heart on the CRT plum, matching the UI. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';

const HEART = [
  '.XX...XX.',
  'XXXX.XXXX',
  'XXXXXXXXX',
  'XXXXXXXXX',
  '.XXXXXXX.',
  '..XXXXX..',
  '...XXX...',
  '....X....',
];
const SIZE = 512;
const CELL = 40;
const png = new PNG({ width: SIZE, height: SIZE });
const fill = (x0: number, y0: number, w: number, h: number, rgb: [number, number, number]) => {
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) png.data.set([...rgb, 255], (y * SIZE + x) * 4);
};
fill(0, 0, SIZE, SIZE, [0x4b, 0x4e, 0x9a]);
fill(32, 32, SIZE - 64, SIZE - 64, [0x3a, 0x23, 0x40]);
const ox = Math.round((SIZE - 9 * CELL) / 2);
const oy = Math.round((SIZE - 8 * CELL) / 2);
HEART.forEach((row, y) =>
  [...row].forEach((c, x) => {
    if (c !== 'X') return;
    fill(ox + x * CELL + 8, oy + y * CELL + 8, CELL, CELL, [0x8a, 0x3a, 0x08]);
    fill(ox + x * CELL, oy + y * CELL, CELL, CELL, y < 4 ? [0xff, 0x9f, 0x1c] : [0xf2, 0x6b, 0x0f]);
  }),
);
mkdirSync(join(__dirname, '..', 'build'), { recursive: true });
writeFileSync(join(__dirname, '..', 'build', 'icon.png'), PNG.sync.write(png));
console.log('wrote build/icon.png');

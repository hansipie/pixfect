/**
 * Deterministic fixture generator (research.md R13).
 * 1. Writes self-authored clean sprites to tests/fixtures/clean/ (if missing).
 * 2. Degrades each one like an AI generator would — non-integer upscale (4–12) with offset,
 *    blur, color noise and tint, JPEG q60–85 — into tests/fixtures/generated/ with a manifest.
 * Usage: npm run fixtures
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { creatureSprite } from '../tests/helpers/sprites';
import { addNoise, blur, rng, scaleNearest } from '../tests/helpers/images';
import { decodePngNode, encodeJpegNode, encodePngNode } from '../tests/helpers/png';
import { createImage, type RgbaImage } from '../src/core/image';

const ROOT = join(__dirname, '..', 'tests', 'fixtures');
const CLEAN = join(ROOT, 'clean');
const OUT = join(ROOT, 'generated');
const CASES = 60;

export interface ManifestEntry {
  file: string;
  clean: string;
  scale: number;
  offset: number;
  logicalWidth: number;
  logicalHeight: number;
}

function tint(img: RgbaImage, dr: number, dg: number, db: number): RgbaImage {
  const d = new Uint8ClampedArray(img.data);
  for (let i = 0; i < d.length; i += 4) {
    d[i] = (d[i] ?? 0) + dr;
    d[i + 1] = (d[i + 1] ?? 0) + dg;
    d[i + 2] = (d[i + 2] ?? 0) + db;
  }
  return createImage(img.width, img.height, d);
}

function ensureCleanSprites(): string[] {
  mkdirSync(CLEAN, { recursive: true });
  const sizes = [16, 20, 24, 32, 40, 48];
  for (let i = 0; i < 12; i++) {
    const name = `sprite-${String(i + 1).padStart(2, '0')}.png`;
    const path = join(CLEAN, name);
    if (!existsSync(path)) {
      writeFileSync(
        path,
        encodePngNode(creatureSprite(sizes[i % sizes.length] ?? 16, 1000 + i, 4 + (i % 5))),
      );
    }
  }
  return readdirSync(CLEAN)
    .filter((f) => f.endsWith('.png'))
    .sort();
}

function main(): void {
  const cleanFiles = ensureCleanSprites();
  mkdirSync(OUT, { recursive: true });
  const r = rng(20261125);
  const manifest: ManifestEntry[] = [];
  for (let i = 0; i < CASES; i++) {
    const cleanName = cleanFiles[i % cleanFiles.length] ?? '';
    const clean = decodePngNode(readFileSync(join(CLEAN, cleanName)));
    const scale = Math.round((4 + r() * 8) * 100) / 100;
    const offset = Math.round(r() * 0.4 * scale * 100) / 100;
    let img = scaleNearest(clean, scale, offset);
    if (r() < 0.7) img = blur(img, 1);
    img = tint(
      img,
      Math.round((r() - 0.5) * 8),
      Math.round((r() - 0.5) * 8),
      Math.round((r() - 0.5) * 8),
    );
    img = addNoise(img, 4, 7000 + i);
    const quality = 60 + Math.floor(r() * 26);
    const file = `case-${String(i + 1).padStart(3, '0')}.jpg`;
    writeFileSync(join(OUT, file), encodeJpegNode(img, quality));
    manifest.push({
      file,
      clean: cleanName,
      scale,
      offset,
      logicalWidth: clean.width,
      logicalHeight: clean.height,
    });
  }
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(
    `pixfect fixtures: ${cleanFiles.length} clean sprites, ${manifest.length} degraded cases → ${OUT}`,
  );
}

main();

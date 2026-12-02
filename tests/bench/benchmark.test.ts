/**
 * SC-001 (grid detection ≥ 90%) and SC-002 (pixel match ≥ 98% when the grid is right)
 * over the generated degraded fixtures. Run with: npm run fixtures && npm run bench
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { process } from '../../src/core/pipeline';
import { DEFAULT_SETTINGS } from '../../src/core/settings';
import { deltaE, rgbToOklab } from '../../src/core/color/oklab';
import { decodeJpegNode, decodePngNode } from '../helpers/png';

const DIR = join(__dirname, '..', 'fixtures', 'generated');
const CLEAN = join(__dirname, '..', 'fixtures', 'clean');
const MATCH_DELTA = 0.06;

interface Entry {
  file: string;
  clean: string;
  logicalWidth: number;
  logicalHeight: number;
}

describe('benchmark', () => {
  it('meets SC-001 and SC-002 on the degraded fixture set', () => {
    const manifestPath = join(DIR, 'manifest.json');
    expect(existsSync(manifestPath), 'run `npm run fixtures` first').toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Entry[];
    expect(manifest.length).toBeGreaterThanOrEqual(50);
    let detected = 0;
    let matched = 0;
    let compared = 0;
    const failures: string[] = [];
    for (const entry of manifest) {
      const input = decodeJpegNode(readFileSync(join(DIR, entry.file)));
      const clean = decodePngNode(readFileSync(join(CLEAN, entry.clean)));
      const { result } = process(input, { ...DEFAULT_SETTINGS });
      if (
        result.pixels.width !== entry.logicalWidth ||
        result.pixels.height !== entry.logicalHeight
      ) {
        failures.push(`${entry.file}: got ${result.pixels.width}x${result.pixels.height}`);
        continue;
      }
      detected++;
      for (let i = 0; i < clean.width * clean.height; i++) {
        const o = i * 4;
        const a = rgbToOklab({ r: clean.data[o]!, g: clean.data[o + 1]!, b: clean.data[o + 2]! });
        const b = rgbToOklab({
          r: result.pixels.data[o]!,
          g: result.pixels.data[o + 1]!,
          b: result.pixels.data[o + 2]!,
        });
        if (deltaE(a, b) < MATCH_DELTA) matched++;
        compared++;
      }
    }
    const detection = detected / manifest.length;
    const pixelMatch = compared ? matched / compared : 0;
    console.log(
      `SC-001 detection: ${(detection * 100).toFixed(1)}%  SC-002 pixel match: ${(pixelMatch * 100).toFixed(2)}%`,
    );
    if (failures.length) console.log(failures.join('\n'));
    expect(detection).toBeGreaterThanOrEqual(0.9);
    expect(pixelMatch).toBeGreaterThanOrEqual(0.98);
  });
});

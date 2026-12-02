/** US1 journeys V1, V2, V3, V6, V7, V9 (quickstart.md) against the real built app. */
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { launch, openSample, SAMPLES, stubSave, waitForResult, type Launched } from './helpers';

let l: Launched;

test.beforeEach(async () => {
  l = await launch();
});

test.afterEach(async () => {
  await l.app.close();
});

function readPng(path: string): PNG {
  return PNG.sync.read(readFileSync(path));
}

async function exportAs(testId: string): Promise<void> {
  await stubSave(l.app, l.outDir);
  await l.page.getByTestId(testId).click();
  await expect(l.page.getByTestId('dialog')).toContainText('SAVED');
  await l.page.getByTestId('dialog-choice-ok').click();
}

test('V1: opens an AI image, cleans it automatically and exports one pixel per logical pixel', async () => {
  await openSample(l, 'ai-knight.png');
  await waitForResult(l.page);
  await expect(l.page.getByTestId('hud')).toContainText('32×32');
  const filled = await l.page.locator('[data-testid="hearts"] [data-filled="true"]').count();
  expect(filled).toBeGreaterThanOrEqual(3);
  await exportAs('export-1x');
  const out = readPng(join(l.outDir, 'ai-knight-pixfect.png'));
  expect([out.width, out.height]).toEqual([32, 32]);
  const truth = readPng(join(SAMPLES, 'ai-knight-clean.png'));
  let close = 0;
  for (let i = 0; i < out.data.length; i += 4) {
    const d =
      Math.abs(out.data[i]! - truth.data[i]!) +
      Math.abs(out.data[i + 1]! - truth.data[i + 1]!) +
      Math.abs(out.data[i + 2]! - truth.data[i + 2]!);
    if (d < 40) close++;
  }
  expect(close / (32 * 32)).toBeGreaterThan(0.98);
});

test('V2: export ×8 turns every logical pixel into a uniform 8×8 block', async () => {
  await openSample(l, 'ai-knight.png');
  await waitForResult(l.page);
  await exportAs('export-scaled');
  const out = readPng(join(l.outDir, 'ai-knight-pixfect-x8.png'));
  expect([out.width, out.height]).toEqual([256, 256]);
  let mismatches = 0;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const j = ((y - (y % 8)) * 256 + (x - (x % 8))) * 4;
      if (out.data.readUInt32BE(i) !== out.data.readUInt32BE(j)) mismatches++;
    }
  expect(mismatches).toBe(0);
});

test('V3: clean ×4 pixel art comes back as the exact 16×16 original', async () => {
  await openSample(l, 'clean-16x16-x4.png');
  await waitForResult(l.page);
  await exportAs('export-1x');
  const out = readPng(join(l.outDir, 'clean-16x16-x4-pixfect.png'));
  const truth = readPng(join(SAMPLES, 'clean-16x16.png'));
  expect([out.width, out.height]).toEqual([16, 16]);
  expect(Buffer.compare(out.data, truth.data)).toBe(0);
});

test('V6: a photo gets low confidence and a hint', async () => {
  await openSample(l, 'photo.jpg');
  await waitForResult(l.page);
  const filled = await l.page.locator('[data-testid="hearts"] [data-filled="true"]').count();
  expect(filled).toBeLessThanOrEqual(2);
  await expect(l.page.getByText('LOW CONFIDENCE - ADJUST GRID')).toBeVisible();
});

test('V7: animated, oversized and corrupt files are rejected and the app stays usable', async () => {
  for (const [file, text] of [
    ['animated.gif', 'SET'],
    ['oversized.png', 'TOO LARGE'],
    ['corrupt.png', 'UNSUPPORTED'],
  ] as const) {
    await openSample(l, file);
    await expect(l.page.getByTestId('dialog')).toContainText(text);
    await l.page.getByTestId('dialog-choice-ok').click();
    await expect(l.page.getByTestId('title-screen')).toBeVisible();
  }
  await openSample(l, 'clean-16x16.png');
  await waitForResult(l.page);
});

test('V9: the app never makes network requests', async () => {
  await openSample(l, 'ai-knight.png');
  await waitForResult(l.page);
  const remote = l.requests.filter(
    (u) => /^(https?|wss?):/.test(u) && !u.startsWith('http://localhost'),
  );
  expect(remote).toEqual([]);
});

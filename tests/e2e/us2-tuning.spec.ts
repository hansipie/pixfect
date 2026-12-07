/** US2 journeys V4 and V5 (quickstart.md), palette import/export, grid overlay, eyedropper and reset. */
import { expect, test } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import {
  launch,
  openSample,
  stubOpen,
  stubSave,
  waitForResult,
  waitIdle,
  type Launched,
} from './helpers';

const PICO8 = new Set([
  '000000',
  '1d2b53',
  '7e2553',
  '008751',
  'ab5236',
  '5f574f',
  'c2c3c7',
  'fff1e8',
  'ff004d',
  'ffa300',
  'ffec27',
  '00e436',
  '29adff',
  '83769c',
  'ff77a8',
  'ffccaa',
]);

let l: Launched;

test.beforeEach(async () => {
  l = await launch();
});

test.afterEach(async () => {
  await l.app.close();
});

function pngColors(path: string): { colors: Set<string>; alphas: Set<number>; png: PNG } {
  const png = PNG.sync.read(readFileSync(path));
  const colors = new Set<string>();
  const alphas = new Set<number>();
  for (let i = 0; i < png.data.length; i += 4) {
    alphas.add(png.data[i + 3]!);
    if (png.data[i + 3] === 255) colors.add(png.data.subarray(i, i + 3).toString('hex'));
  }
  return { colors, alphas, png };
}

async function exportResult(): Promise<string> {
  await stubSave(l.app, l.outDir);
  await l.page.getByTestId('export-1x').click();
  await expect(l.page.getByTestId('dialog')).toContainText('SAVED');
  const path = (await l.page.locator('#dialog-message').textContent()) ?? '';
  await l.page.getByTestId('dialog-choice-ok').click();
  return path;
}

test('V4: manual tuning updates the preview within 1 s and maps to PICO-8', async () => {
  await openSample(l, 'ai-knight.png');
  await waitForResult(l.page);
  // Fewer colors via the keyboard: focus the COLORS stepper and press Left 24 times (32 → 8).
  await l.page.getByTestId('colors').focus();
  for (let i = 0; i < 24; i++) await l.page.keyboard.press('ArrowLeft');
  await expect(l.page.getByTestId('colors')).toContainText('8');
  await waitIdle(l.page);
  expect(await l.page.getByTestId('swatches').locator('[data-color]').count()).toBeLessThanOrEqual(
    8,
  );

  // dispatchEvent skips Playwright's actionability wait (animation frames are throttled in the
  // hidden test window), so the timer measures the app's update latency only.
  const started = Date.now();
  await l.page.getByTestId('palette-pico-8').dispatchEvent('click');
  // Poll every 20 ms so the measurement reflects the app, not the test's retry back-off.
  let updated = false;
  while (!updated && Date.now() - started < 2000) {
    const colors = await l.page
      .getByTestId('swatches')
      .locator('[data-color]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-color')));
    updated = colors.length === 16 && colors.every((c) => PICO8.has(c ?? ''));
    if (!updated) await l.page.waitForTimeout(20);
  }
  const elapsed = Date.now() - started;
  expect(updated).toBe(true);
  expect(elapsed).toBeLessThan(1000);

  await waitIdle(l.page);
  const { colors } = pngColors(await exportResult());
  for (const c of colors) expect(PICO8.has(c)).toBe(true);
});

test('manual grid changes the logical size; RESET returns to the detected grid', async () => {
  await openSample(l, 'ai-knight.png');
  await waitForResult(l.page);
  await expect(l.page.getByTestId('hud')).toContainText('32×32');
  await l.page.getByTestId('grid-manual').click();
  await expect(l.page.getByTestId('grid-manual')).toContainText('MANUAL◀');
  await l.page.getByTestId('cell').focus();
  for (let i = 0; i < 43; i++) await l.page.keyboard.press('ArrowRight'); // 8.6 → 12.9
  await expect(l.page.getByTestId('hud')).not.toContainText('32×32');
  await l.page.getByTestId('reset').click();
  await expect(l.page.getByTestId('grid-auto')).toContainText('AUTO◀');
  await expect(l.page.getByTestId('hud')).toContainText('32×32');
});

test('V5: automatic background removal gives transparent corners and binary alpha', async () => {
  await openSample(l, 'ai-slime-whitebg.jpg');
  await waitForResult(l.page);
  await l.page.getByTestId('bg-auto').click();
  await expect(l.page.getByTestId('bg-auto')).toContainText('AUTO◀');
  await waitIdle(l.page);
  const { png, alphas } = pngColors(await exportResult());
  expect(png.data[3]).toBe(0);
  expect([...alphas].every((a) => a === 0 || a === 255)).toBe(true);
});

test('eyedropper picks the background color from the original', async () => {
  await openSample(l, 'ai-slime-whitebg.jpg');
  await waitForResult(l.page);
  await l.page.getByTestId('bg-pick').click();
  await expect(l.page.getByTestId('bg-pick')).toContainText('CLICK THE ORIGINAL');
  await l.page.getByTestId('canvas-original-layer').click({ position: { x: 2, y: 2 } });
  await expect(l.page.getByTestId('bg-pick')).toContainText(/PICK #F/);
});

test('imports a GIMP palette and saves the palette as .hex', async () => {
  const gpl = join(l.outDir, 'duo.gpl');
  writeFileSync(gpl, 'GIMP Palette\nName: Duo\n#\n 20  20  40 dark\n240 220 180 light\n');
  await openSample(l, 'ai-knight.png');
  await waitForResult(l.page);
  await stubOpen(l.app, [gpl]);
  await l.page.getByTestId('palette-import').click();
  await expect(l.page.getByTestId('palette-imported')).toContainText('DUO◀');
  await expect(l.page.getByTestId('swatches').locator('[data-color]')).toHaveCount(2);
  await waitIdle(l.page);
  const { colors } = pngColors(await exportResult());
  for (const c of colors) expect(['141428', 'f0dcb4']).toContain(c);

  await stubSave(l.app, l.outDir);
  await l.page.getByTestId('save-palette-hex').click();
  await expect(l.page.getByTestId('dialog')).toContainText('ai-knight-palette.hex');
  const hex = readFileSync(join(l.outDir, 'ai-knight-palette.hex'), 'utf8').trim().split('\n');
  expect(hex.sort()).toEqual(['141428', 'f0dcb4']);
});

test('grid overlay can be shown on both panes', async () => {
  await openSample(l, 'ai-knight.png');
  await waitForResult(l.page);
  await expect(l.page.getByTestId('grid-overlay')).toHaveCount(0);
  await l.page.getByTestId('grid-toggle').click();
  for (const pane of ['canvas-original', 'canvas-result']) {
    const overlay = l.page.getByTestId(pane).getByTestId('grid-overlay');
    await expect(overlay).toBeVisible();
    expect(await overlay.locator('line').count()).toBeGreaterThan(60);
  }
});

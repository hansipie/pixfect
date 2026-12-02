/** US3 journey V8 (quickstart.md): a set of 5 frames shares one palette and exports in one action. */
import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { launch, openSample, SAMPLES, stubOpen, waitIdle, type Launched } from './helpers';

const FRAMES = [1, 2, 3, 4, 5].map((i) => join(SAMPLES, 'frames', `frame-${i}.png`));

let l: Launched;

test.beforeEach(async () => {
  l = await launch();
});

test.afterEach(async () => {
  await l.app.close();
});

test('V8: SET → 5 frames → 16 colors → EXPORT ALL writes 5 files with one shared palette', async () => {
  await stubOpen(l.app, FRAMES);
  await l.page.getByTestId('menu-set').click();
  await expect(l.page.getByTestId('set-strip')).toContainText('SET 5 IMAGES');
  await expect(l.page.getByTestId('hud')).toContainText('COLORS', { timeout: 20_000 });
  await l.page.getByTestId('colors').focus();
  for (let i = 0; i < 16; i++) await l.page.keyboard.press('ArrowLeft');
  await expect(l.page.getByTestId('colors')).toContainText('16');
  await waitIdle(l.page);
  await expect(l.page.getByTestId('export-all')).toBeEnabled();

  await stubOpen(l.app, [l.outDir]); // the folder picker is an open dialog
  await l.page.getByTestId('export-all').click();
  await expect(l.page.getByTestId('dialog')).toContainText('5 FILES SAVED');

  const files = readdirSync(l.outDir)
    .filter((f) => f.endsWith('.png'))
    .sort();
  expect(files).toEqual([1, 2, 3, 4, 5].map((i) => `frame-${i}-pixfect.png`));
  const union = new Set<string>();
  for (const f of files) {
    const png = PNG.sync.read(readFileSync(join(l.outDir, f)));
    expect([png.width, png.height]).toEqual([24, 24]);
    for (let i = 0; i < png.data.length; i += 4)
      union.add(png.data.subarray(i, i + 3).toString('hex'));
  }
  expect(union.size).toBeLessThanOrEqual(16);
});

test('selecting a set member shows it in the panes', async () => {
  await stubOpen(l.app, FRAMES);
  await l.page.getByTestId('menu-set').click();
  await expect(l.page.getByTestId('set-strip')).toContainText('SET 5 IMAGES');
  await l.page.locator('[data-testid^="set-thumb-"]').nth(3).click();
  await expect(l.page.getByTestId('workspace')).toHaveAttribute('data-file', 'frame-4.png');
});

test('an animated file offers to load its frames as a set', async () => {
  await openSample(l, 'animated.gif');
  await expect(l.page.getByTestId('dialog')).toContainText('ANIMATED');
  await stubOpen(l.app, FRAMES.slice(0, 2));
  await l.page.getByTestId('dialog-choice-load-as-set').click();
  await expect(l.page.getByTestId('set-strip')).toContainText('SET 2 IMAGES');
});

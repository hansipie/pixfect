/**
 * Visual regression snapshots of the three screens (contracts/ui-design.md › Testability).
 * The window is shown inactive for these tests only (hidden windows return stale frames), and
 * screenshots are compared with committed baselines (≤ 2% of pixels may differ).
 * Set PIXFECT_UPDATE_SNAPSHOTS=1 to refresh the baselines (and the title screenshot in docs/).
 */
import { expect, test } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { launch, openSample, ROOT, waitForResult, waitIdle, type Launched } from './helpers';

const BASELINES = join(__dirname, '__snapshots__', 'visual');
const MAX_DIFF_RATIO = 0.02;

let l: Launched;

test.beforeEach(async () => {
  l = await launch({ show: true });
  await l.page.setViewportSize({ width: 1280, height: 820 });
  await l.page.emulateMedia({ reducedMotion: 'reduce' }); // no blinking arrow in snapshots
  await l.page.evaluate(async () => {
    await (globalThis as unknown as { document: { fonts: { ready: Promise<unknown> } } }).document
      .fonts.ready;
  });
});

test.afterEach(async () => {
  await l.app.close();
});

async function capture(): Promise<Buffer> {
  await l.page.waitForTimeout(300);
  return l.page.screenshot({ animations: 'disabled' });
}

function diffRatio(a: PNG, b: PNG): number {
  if (a.width !== b.width || a.height !== b.height) return 1;
  let diff = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.max(
      Math.abs(a.data[i]! - b.data[i]!),
      Math.abs(a.data[i + 1]! - b.data[i + 1]!),
      Math.abs(a.data[i + 2]! - b.data[i + 2]!),
    );
    if (d > 16) diff++;
  }
  return diff / (a.width * a.height);
}

async function matchSnapshot(name: string, docsCopy?: string): Promise<void> {
  const shot = await capture();
  mkdirSync(BASELINES, { recursive: true });
  const path = join(BASELINES, name);
  if (process.env['PIXFECT_UPDATE_SNAPSHOTS'] === '1' || !existsSync(path)) {
    writeFileSync(path, shot);
    if (docsCopy) writeFileSync(join(ROOT, 'docs', docsCopy), shot);
    test.info().annotations.push({ type: 'snapshot', description: `wrote baseline ${name}` });
    return;
  }
  const ratio = diffRatio(PNG.sync.read(shot), PNG.sync.read(readFileSync(path)));
  if (ratio > MAX_DIFF_RATIO) {
    mkdirSync(test.info().outputDir, { recursive: true });
    writeFileSync(join(test.info().outputDir, `actual-${name}`), shot);
  }
  expect(ratio).toBeLessThanOrEqual(MAX_DIFF_RATIO);
}

test('title screen', async () => {
  mkdirSync(join(ROOT, 'docs'), { recursive: true });
  await expect(l.page.getByTestId('title-screen')).toBeVisible();
  await matchSnapshot('title.png', 'screenshot-title.png');
});

test('workspace', async () => {
  await openSample(l, 'ai-knight.png');
  await waitForResult(l.page);
  await waitIdle(l.page);
  // No docs copy: docs/screenshot-workspace.png is a hand-made capture of a real sprite.
  await matchSnapshot('workspace.png');
});

test('dialog', async () => {
  await openSample(l, 'animated.gif');
  await expect(l.page.getByTestId('dialog')).toBeVisible();
  await matchSnapshot('dialog.png');
});

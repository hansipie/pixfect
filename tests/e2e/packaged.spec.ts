/**
 * Smoke test of the packaged Linux build (T092). Runs only with PIXFECT_PACKAGED=1 after
 * `npm run dist`. The app blocks every remote request, so this also exercises offline use.
 */
import { _electron as electron, expect, test } from '@playwright/test';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { ROOT, SAMPLES } from './helpers';

const BINARY = join(ROOT, 'dist', 'linux-unpacked', 'pixfect');

test.skip(
  process.env['PIXFECT_PACKAGED'] !== '1' || !existsSync(BINARY),
  'packaged build not requested',
);

test('packaged app opens, cleans and exports an image without network access', async () => {
  const out = mkdtempSync(join(tmpdir(), 'pixfect-pkg-'));
  const app = await electron.launch({
    executablePath: BINARY,
    env: { ...process.env, PIXFECT_E2E: '1' },
  });
  const page = await app.firstWindow();
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await app.evaluate(
    ({ dialog }, args) => {
      dialog.showOpenDialog = (async () => ({
        canceled: false,
        filePaths: [args.file],
      })) as typeof dialog.showOpenDialog;
      dialog.showSaveDialog = (async () => ({
        canceled: false,
        filePath: args.save,
      })) as typeof dialog.showSaveDialog;
    },
    { file: join(SAMPLES, 'ai-knight.png'), save: join(out, 'knight.png') },
  );
  await page.getByTestId('menu-open').click();
  await expect(page.getByTestId('hud')).toContainText('32×32', { timeout: 20_000 });
  await page.getByTestId('export-1x').click();
  await expect(page.getByTestId('dialog')).toContainText('SAVED');
  const png = PNG.sync.read(readFileSync(join(out, 'knight.png')));
  expect([png.width, png.height]).toEqual([32, 32]);
  expect(requests.filter((u) => /^(https?|wss?):/.test(u))).toEqual([]);
  await app.close();
});

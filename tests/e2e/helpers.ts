/** Shared Playwright helpers: launch the built app hidden, and stub native dialogs in main. */
import {
  _electron as electron,
  expect,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const ROOT = join(__dirname, '..', '..');
export const SAMPLES = join(ROOT, 'tests', 'fixtures', 'samples');

export interface Launched {
  app: ElectronApplication;
  page: Page;
  outDir: string;
  requests: string[];
}

export async function launch(opts: { show?: boolean } = {}): Promise<Launched> {
  const outDir = mkdtempSync(join(tmpdir(), 'pixfect-e2e-'));
  const app = await electron.launch({
    args: [join(ROOT, 'out', 'main', 'index.js')],
    env: {
      ...process.env,
      PIXFECT_E2E: '1',
      PIXFECT_E2E_SHOW: opts.show ? '1' : '0',
      ELECTRON_DISABLE_SECURITY_WARNINGS: '1',
    },
  });
  const page = await app.firstWindow();
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.waitForSelector('[data-testid="title-screen"]');
  return { app, page, outDir, requests };
}

/** Makes the next open dialog(s) return these paths. */
export async function stubOpen(app: ElectronApplication, paths: string[]): Promise<void> {
  await app.evaluate(({ dialog }, filePaths) => {
    dialog.showOpenDialog = (async () => ({
      canceled: false,
      filePaths,
    })) as typeof dialog.showOpenDialog;
  }, paths);
}

/** Makes save dialogs write into `dir` using the suggested file name. */
export async function stubSave(app: ElectronApplication, dir: string): Promise<void> {
  await app.evaluate(({ dialog }, outDir) => {
    dialog.showSaveDialog = (async (...args: unknown[]) => {
      const opts = (args.length > 1 ? args[1] : args[0]) as { defaultPath?: string };
      // defaultPath may include the remembered folder: keep only the suggested file name.
      const name = (opts.defaultPath ?? 'out.png').split(/[\\/]/).pop() ?? 'out.png';
      return { canceled: false, filePath: `${outDir}/${name}` };
    }) as typeof dialog.showSaveDialog;
  }, dir);
}

export async function openSample(l: Launched, name: string): Promise<void> {
  await stubOpen(l.app, [join(SAMPLES, name)]);
  await l.page.getByTestId('menu-open').click();
}

export async function waitForResult(page: Page): Promise<void> {
  await page.getByTestId('hud').filter({ hasText: 'COLORS' }).waitFor({ timeout: 20_000 });
}

/** Waits until a settings change has been debounced and processed. */
export async function waitIdle(page: Page): Promise<void> {
  await page.waitForTimeout(250);
  await expect(page.getByTestId('hud')).not.toContainText('PROCESSING', { timeout: 20_000 });
}

/**
 * Regression: `npm run dev` must render the app. The dev server injects an inline script and a
 * websocket, which the production CSP forbids; this checks the dev-only relaxation works.
 */
import { _electron as electron, expect, test } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import { ROOT } from './helpers';

/** Terminal color codes (ESC[...m) that Vite puts around the port number. */
const ANSI_COLORS = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

let server: ChildProcess | undefined;
let url = '';

test.beforeAll(async () => {
  // electron-vite also starts its own Electron and stops the server when that one exits. CI runners
  // may forbid the Chromium sandbox, so it is disabled here, as Playwright does for the tested app.
  server = spawn('npx', ['electron-vite', 'dev', '--rendererOnly', '--noSandbox'], {
    cwd: ROOT,
    detached: true,
    env: { ...process.env, PIXFECT_E2E: '1' },
  });
  server.stderr?.pipe(process.stderr); // the only trace of why the server stopped, if it does
  url = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('dev server did not start')), 60_000);
    server?.stdout?.on('data', (chunk: Buffer) => {
      const m = /Local:\s+(http:\/\/localhost:\d+)/.exec(chunk.toString().replace(ANSI_COLORS, ''));
      if (m?.[1]) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
  });
});

test.afterAll(() => {
  // A server that already stopped has no process group left to kill.
  if (server?.pid && server.exitCode === null) process.kill(-server.pid);
});

test('the app renders when served by the Vite dev server', async () => {
  const app = await electron.launch({
    args: [join(ROOT, 'out', 'main', 'index.js')],
    env: { ...process.env, PIXFECT_E2E: '1', ELECTRON_RENDERER_URL: url },
  });
  const page = await app.firstWindow();
  const cspErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy|websocket/i.test(m.text()))
      cspErrors.push(m.text());
  });
  await page.reload();
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
  expect(cspErrors).toEqual([]);
  await app.close();
});

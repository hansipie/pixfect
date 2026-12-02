/** Secure BrowserWindow factory (research.md R12). */
import { BrowserWindow, session, shell } from 'electron';
import { join } from 'node:path';

const DEV_URL = process.env['ELECTRON_RENDERER_URL'];

/**
 * Production: scripts from the app only. Dev server only: Vite's inline React-refresh preamble
 * and its hot-reload websocket must be allowed, otherwise React never mounts.
 */
const CSP = [
  "default-src 'self'",
  DEV_URL ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  DEV_URL ? "connect-src 'self' ws://localhost:* http://localhost:*" : "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export function installSecurityPolicies(): void {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [CSP] } });
  });
  // Pixfect is fully offline (FR-023): refuse every remote request.
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const allowed =
      /^(file|devtools|data|blob|chrome-extension):/.test(details.url) || isDevServer(details.url);
    callback({ cancel: !allowed });
  });
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
}

/** True for requests to the local Vite dev server (http and its hot-reload websocket). */
export function isDevServer(url: string, devUrl: string | undefined = DEV_URL): boolean {
  if (!devUrl) return false;
  try {
    const dev = new URL(devUrl);
    const u = new URL(url);
    return /^(https?|wss?):$/.test(u.protocol) && u.host === dev.host;
  } catch {
    return false;
  }
}

export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#34366F',
    title: 'Pixfect',
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });
  win.setMenuBarVisibility(false);
  // E2E runs keep the window hidden so tests do not take over the user's screen.
  if (process.env['PIXFECT_E2E'] !== '1') win.once('ready-to-show', () => win.show());
  // Visual snapshots need real frames: show the window without taking focus.
  else if (process.env['PIXFECT_E2E_SHOW'] === '1')
    win.once('ready-to-show', () => win.showInactive());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (!isDevServer(url)) event.preventDefault();
  });
  void shell; // shell.openExternal is intentionally never used: no links leave the app.

  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (devUrl) void win.loadURL(devUrl);
  else void win.loadFile(join(__dirname, '../renderer/index.html'));
  return win;
}

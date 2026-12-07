/** Electron entry point: wires real I/O into the IPC handlers and opens the window. */
import { app, BrowserWindow, clipboard, dialog, ipcMain } from 'electron';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { createHandlers, type Handlers } from './ipc';
import { listImages } from './listImages';
import { createMainWindow, installSecurityPolicies } from './window';
import { CHANNEL_PREFIX, IpcError, type IpcResult } from '../shared/bridge';

function focused(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
}

function register(handlers: Handlers): void {
  for (const [name, fn] of Object.entries(handlers) as Array<
    [string, (...a: unknown[]) => Promise<unknown>]
  >) {
    ipcMain.handle(
      CHANNEL_PREFIX + name,
      async (_event, ...args: unknown[]): Promise<IpcResult<unknown>> => {
        try {
          return { ok: true, value: await fn(...args) };
        } catch (err) {
          if (err instanceof IpcError)
            return { ok: false, error: { code: err.code, message: err.message } };
          console.error('pixfect: unexpected IPC failure in', name, err);
          return { ok: false, error: { code: 'io', message: 'UNEXPECTED ERROR' } };
        }
      },
    );
  }
}

app.whenReady().then(() => {
  installSecurityPolicies();
  const handlers = createHandlers({
    async showOpenDialog({ multi, extensions, title, defaultPath }) {
      const win = focused();
      const opts: Electron.OpenDialogOptions = {
        title,
        ...(defaultPath ? { defaultPath } : {}),
        properties: multi ? ['openFile', 'multiSelections'] : ['openFile'],
        filters: [{ name: 'Supported', extensions: [...extensions] }],
      };
      return win ? dialog.showOpenDialog(win, opts) : dialog.showOpenDialog(opts);
    },
    async showSaveDialog({ defaultPath, extensions }) {
      const win = focused();
      const opts: Electron.SaveDialogOptions = {
        defaultPath,
        filters: [{ name: extensions[0] ?? 'file', extensions: [...extensions] }],
      };
      return win ? dialog.showSaveDialog(win, opts) : dialog.showSaveDialog(opts);
    },
    async showFolderDialog({ defaultPath }) {
      const win = focused();
      const opts: Electron.OpenDialogOptions = {
        properties: ['openDirectory', 'createDirectory'],
        ...(defaultPath ? { defaultPath } : {}),
      };
      return win ? dialog.showOpenDialog(win, opts) : dialog.showOpenDialog(opts);
    },
    readFile: async (p) => new Uint8Array(await fs.readFile(p)),
    fileSize: async (p) => (await fs.stat(p)).size,
    writeFile: async (p, b) => fs.writeFile(p, b),
    exists: async (p) =>
      fs.access(p).then(
        () => true,
        () => false,
      ),
    listImages,
    async readClipboardPng() {
      for (const item of await clipboard.read()) {
        if (item.types.includes('image/png')) {
          const blob = await item.getType('image/png');
          return new Uint8Array(await blob.arrayBuffer());
        }
      }
      return null;
    },
    prefsPath: join(app.getPath('userData'), 'prefs.json'),
  });
  register(handlers);
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

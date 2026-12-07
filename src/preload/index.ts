/** Exposes the typed window.pixfect bridge; the renderer never touches Node or Electron directly. */
import { contextBridge, ipcRenderer, webUtils } from 'electron';
import {
  CHANNEL_PREFIX,
  IpcError,
  type BridgeMethod,
  type IpcResult,
  type PixfectBridge,
} from '../shared/bridge';

async function call<T>(method: BridgeMethod, ...args: unknown[]): Promise<T> {
  const res = (await ipcRenderer.invoke(CHANNEL_PREFIX + method, ...args)) as IpcResult<T>;
  if (res.ok) return res.value;
  throw new IpcError(res.error.code, res.error.message);
}

const bridge: PixfectBridge = {
  openImages: (opts) => call('openImages', opts),
  readDroppedFile: (path) => call('readDroppedFile', path),
  reloadFile: (token) => call('reloadFile', token),
  scanFolder: () => call('scanFolder'),
  readClipboardImage: () => call('readClipboardImage'),
  openPalette: () => call('openPalette'),
  saveFile: (opts) => call('saveFile', opts),
  saveMany: (files, nextTo) => call('saveMany', files, nextTo),
  getPrefs: () => call('getPrefs'),
  setPrefs: (p) => call('setPrefs', p),
  pathForFile: (file) => webUtils.getPathForFile(file),
};

contextBridge.exposeInMainWorld('pixfect', bridge);

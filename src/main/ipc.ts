/** Main-process IPC handlers with argument validation (contracts/ipc.md). I/O is injected for tests. */
import {
  DEFAULT_PREFS,
  IMAGE_EXTENSIONS,
  IpcError,
  MAX_FILE_BYTES,
  PALETTE_EXTENSIONS,
  SAVE_FILTERS,
  type FilePayload,
  type PixfectBridge,
  type SaveFilter,
  type UiPrefs,
} from '../shared/bridge';

export interface MainDeps {
  /** `defaultPath` is the last folder the user opened or saved in, when there is one. */
  showOpenDialog(opts: {
    multi: boolean;
    extensions: readonly string[];
    title: string;
    defaultPath?: string;
  }): Promise<{ canceled: boolean; filePaths: string[] }>;
  showSaveDialog(opts: {
    defaultPath: string;
    extensions: readonly string[];
  }): Promise<{ canceled: boolean; filePath?: string }>;
  showFolderDialog(opts: { defaultPath?: string }): Promise<{
    canceled: boolean;
    filePaths: string[];
  }>;
  readFile(path: string): Promise<Uint8Array>;
  fileSize(path: string): Promise<number>;
  writeFile(path: string, bytes: Uint8Array): Promise<void>;
  exists(path: string): Promise<boolean>;
  /** Image paths of a directory tree, relative to `dir`. */
  listImages(dir: string): Promise<string[]>;
  readClipboardPng(): Promise<Uint8Array | null> | Uint8Array | null;
  prefsPath: string;
}

export type Handlers = Omit<PixfectBridge, 'pathForFile'>;

function baseName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

function extension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}

function dirName(path: string): string | null {
  const cut = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
  if (cut < 0) return null;
  return cut === 0 ? path.slice(0, 1) : path.slice(0, cut);
}

function joinPath(dir: string, name: string): string {
  const sep = dir.includes('\\') && !dir.includes('/') ? '\\' : '/';
  return dir.endsWith(sep) ? dir + name : dir + sep + name;
}

function requireString(v: unknown, what: string): string {
  if (typeof v !== 'string' || v.length === 0 || v.length > 4096) {
    throw new IpcError('invalid-argument', `INVALID ${what}`);
  }
  return v;
}

function requireBytes(v: unknown): Uint8Array {
  if (!(v instanceof Uint8Array)) throw new IpcError('invalid-argument', 'INVALID FILE DATA');
  if (v.length > MAX_FILE_BYTES) throw new IpcError('too-large', 'FILE TOO LARGE - MAX 50 MB');
  return v;
}

/** Sanitizes a suggested file name: no directories, no control characters. */
function safeName(name: string): string {
  const cleaned = [...baseName(name)]
    .map((ch) => (ch.charCodeAt(0) < 0x20 || '<>:"|?*'.includes(ch) ? '_' : ch))
    .join('');
  if (cleaned.length === 0 || cleaned === '.' || cleaned === '..') {
    throw new IpcError('invalid-argument', 'INVALID FILE NAME');
  }
  return cleaned;
}

function validatePrefs(p: Partial<UiPrefs>): void {
  if (p.lastExportScale !== undefined) {
    if (!Number.isInteger(p.lastExportScale) || p.lastExportScale < 1 || p.lastExportScale > 32) {
      throw new IpcError('invalid-argument', 'INVALID EXPORT SCALE');
    }
  }
  if (p.defaultZoom !== undefined && p.defaultZoom !== 'fit') {
    if (!Number.isInteger(p.defaultZoom) || p.defaultZoom < 1 || p.defaultZoom > 32) {
      throw new IpcError('invalid-argument', 'INVALID ZOOM');
    }
  }
}

export function createHandlers(deps: MainDeps): Handlers {
  async function readChecked(path: string, allowed: readonly string[]): Promise<FilePayload> {
    const name = baseName(path);
    if (!allowed.includes(extension(name))) {
      throw new IpcError('unsupported', 'UNSUPPORTED FILE - USE PNG, JPEG OR WEBP');
    }
    if (!(await deps.exists(path))) throw new IpcError('not-found', 'FILE NOT FOUND');
    if ((await deps.fileSize(path)) > MAX_FILE_BYTES)
      throw new IpcError('too-large', 'FILE TOO LARGE - MAX 50 MB');
    try {
      return { fileName: name, bytes: await deps.readFile(path) };
    } catch {
      throw new IpcError('io', 'COULD NOT READ FILE');
    }
  }

  /**
   * The prefs file holds the renderer's UiPrefs plus `lastDirectory`, which only the main process
   * reads and writes: the renderer never sees or sets file-system paths.
   */
  async function readStore(): Promise<Record<string, unknown>> {
    if (!(await deps.exists(deps.prefsPath))) return {};
    const parsed: unknown = JSON.parse(
      new TextDecoder().decode(await deps.readFile(deps.prefsPath)),
    );
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  }

  async function writeStore(patch: Record<string, unknown>): Promise<void> {
    let current: Record<string, unknown> = {};
    try {
      current = await readStore();
    } catch {
      // Unreadable file: start over rather than fail the user's action.
    }
    await deps.writeFile(
      deps.prefsPath,
      new TextEncoder().encode(JSON.stringify({ ...current, ...patch })),
    );
  }

  async function readPrefs(): Promise<UiPrefs> {
    try {
      const store = await readStore();
      const prefs: Partial<UiPrefs> = {};
      if (store['defaultZoom'] !== undefined)
        prefs.defaultZoom = store['defaultZoom'] as UiPrefs['defaultZoom'];
      if (store['lastExportScale'] !== undefined)
        prefs.lastExportScale = store['lastExportScale'] as number;
      validatePrefs(prefs);
      return { ...DEFAULT_PREFS, ...prefs };
    } catch (err) {
      // A broken prefs file must never block the app: fall back to defaults.
      console.warn('pixfect: ignoring unreadable prefs file', err);
      return { ...DEFAULT_PREFS };
    }
  }

  /** Last folder the user opened or saved in, or undefined (first launch, broken file). */
  async function lastDirectory(): Promise<string | undefined> {
    try {
      const dir = (await readStore())['lastDirectory'];
      return typeof dir === 'string' && dir.length > 0 && dir.length <= 4096 ? dir : undefined;
    } catch {
      return undefined;
    }
  }

  /** Remembering the folder is a convenience: it must never make an open or save fail. */
  async function rememberDirectory(dir: string | null): Promise<void> {
    if (!dir) return;
    try {
      await writeStore({ lastDirectory: dir });
    } catch (err) {
      console.warn('pixfect: could not remember the last folder', err);
    }
  }

  const withDefault = (dir: string | undefined) => (dir ? { defaultPath: dir } : {});

  /** Paths of opened images, keyed by the opaque token handed to the renderer for reloading. */
  const reloadPaths = new Map<string, string>();
  let nextToken = 0;
  function issueToken(path: string): string {
    nextToken += 1;
    const token = `img-${nextToken}`;
    reloadPaths.set(token, path);
    return token;
  }
  const withReloadToken = (path: string, file: FilePayload): FilePayload => ({
    ...file,
    reloadToken: issueToken(path),
  });

  /** Folder of the opened image `token` stands for; the last folder for pasted images. */
  async function saveDirectory(token: unknown): Promise<string | undefined> {
    const path =
      token === undefined ? undefined : reloadPaths.get(requireString(token, 'RELOAD TOKEN'));
    return (path && dirName(path)) || lastDirectory();
  }

  return {
    async openImages(opts) {
      if (typeof opts?.multi !== 'boolean')
        throw new IpcError('invalid-argument', 'INVALID OPTIONS');
      const res = await deps.showOpenDialog({
        multi: opts.multi,
        extensions: IMAGE_EXTENSIONS,
        title: opts.multi ? 'OPEN IMAGE SET' : 'OPEN IMAGE',
        ...withDefault(await lastDirectory()),
      });
      if (res.canceled) return [];
      const out: FilePayload[] = [];
      for (const p of res.filePaths)
        out.push(withReloadToken(p, await readChecked(p, IMAGE_EXTENSIONS)));
      const [first] = res.filePaths;
      if (first) await rememberDirectory(dirName(first));
      return out;
    },

    async readDroppedFile(path) {
      const checked = requireString(path, 'PATH');
      const file = await readChecked(checked, IMAGE_EXTENSIONS);
      await rememberDirectory(dirName(checked));
      return withReloadToken(checked, file);
    },

    async reloadFile(token) {
      const path = reloadPaths.get(requireString(token, 'RELOAD TOKEN'));
      if (!path) throw new IpcError('not-found', 'NOTHING TO RELOAD');
      return { ...(await readChecked(path, IMAGE_EXTENSIONS)), reloadToken: token };
    },

    async scanFolder() {
      const res = await deps.showFolderDialog(withDefault(await lastDirectory()));
      const dir = res.filePaths[0];
      if (res.canceled || !dir) return null;
      let names: string[];
      try {
        names = await deps.listImages(dir);
      } catch (err) {
        console.warn('pixfect: could not list folder', err);
        throw new IpcError('io', 'COULD NOT READ FOLDER');
      }
      await rememberDirectory(dir);
      return {
        folderName: baseName(dir),
        files: names.map((name) => ({ name, token: issueToken(joinPath(dir, name)) })),
      };
    },

    async readClipboardImage() {
      return deps.readClipboardPng();
    },

    async openPalette() {
      const res = await deps.showOpenDialog({
        multi: false,
        extensions: PALETTE_EXTENSIONS,
        title: 'IMPORT PALETTE',
        ...withDefault(await lastDirectory()),
      });
      const first = res.filePaths[0];
      if (res.canceled || !first) return null;
      const file = await readChecked(first, PALETTE_EXTENSIONS);
      await rememberDirectory(dirName(first));
      return file;
    },

    async saveFile(opts) {
      const name = safeName(requireString(opts?.suggestedName, 'FILE NAME'));
      if (!SAVE_FILTERS.includes(opts.filters as SaveFilter))
        throw new IpcError('invalid-argument', 'INVALID FILE TYPE');
      const bytes = requireBytes(opts.bytes);
      const dir = await saveDirectory(opts.nextTo);
      const res = await deps.showSaveDialog({
        defaultPath: dir ? joinPath(dir, name) : name,
        extensions: [opts.filters],
      });
      if (res.canceled || !res.filePath) return null;
      await deps.writeFile(res.filePath, bytes);
      await rememberDirectory(dirName(res.filePath));
      return res.filePath;
    },

    async saveMany(files, nextTo) {
      if (!Array.isArray(files) || files.length === 0)
        throw new IpcError('invalid-argument', 'NOTHING TO SAVE');
      const prepared = files.map((f) => ({
        name: safeName(requireString(f?.name, 'FILE NAME')),
        bytes: requireBytes(f.bytes),
      }));
      const res = await deps.showFolderDialog(withDefault(await saveDirectory(nextTo)));
      const dir = res.filePaths[0];
      if (res.canceled || !dir) return null;
      await rememberDirectory(dir);
      const written: string[] = [];
      const used = new Set<string>();
      for (const f of prepared) {
        const ext = extension(f.name);
        const stem = ext ? f.name.slice(0, -(ext.length + 1)) : f.name;
        let candidate = f.name;
        for (let n = 2; used.has(candidate) || (await deps.exists(joinPath(dir, candidate))); n++) {
          candidate = ext ? `${stem}-${n}.${ext}` : `${stem}-${n}`;
        }
        used.add(candidate);
        const path = joinPath(dir, candidate);
        await deps.writeFile(path, f.bytes);
        written.push(path);
      }
      return written;
    },

    getPrefs: readPrefs,

    async setPrefs(p) {
      if (typeof p !== 'object' || p === null)
        throw new IpcError('invalid-argument', 'INVALID PREFS');
      validatePrefs(p);
      // Only UiPrefs keys are accepted from the renderer; lastDirectory is preserved.
      const patch: Partial<UiPrefs> = {};
      if (p.defaultZoom !== undefined) patch.defaultZoom = p.defaultZoom;
      if (p.lastExportScale !== undefined) patch.lastExportScale = p.lastExportScale;
      await writeStore({ ...(await readPrefs()), ...patch });
    },
  };
}

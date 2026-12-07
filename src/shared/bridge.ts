/** Typed contract of window.pixfect shared by main, preload and renderer (contracts/ipc.md). */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif'] as const;
export const PALETTE_EXTENSIONS = ['hex', 'gpl', 'png'] as const;
export const SAVE_FILTERS = ['png', 'hex', 'gpl'] as const;

export type SaveFilter = (typeof SAVE_FILTERS)[number];

export interface FilePayload {
  fileName: string;
  bytes: Uint8Array;
  /**
   * Opaque handle to read the same file again from disk (reloadFile). Set by main for images read
   * from a path; absent for pasted images and drops without a path. Never a file-system path.
   */
  reloadToken?: string;
}

/** An image found by scanFolder. */
export interface ScannedFile {
  /** Path relative to the chosen folder, for display only. */
  name: string;
  /** Opaque handle to read the file with reloadFile. */
  token: string;
}

export interface FolderListing {
  folderName: string;
  files: ScannedFile[];
}

export interface UiPrefs {
  defaultZoom: 'fit' | number;
  lastExportScale: number;
}

export const DEFAULT_PREFS: Readonly<UiPrefs> = Object.freeze({
  defaultZoom: 'fit',
  lastExportScale: 8,
});

export type IpcErrorCode = 'invalid-argument' | 'unsupported' | 'too-large' | 'not-found' | 'io';

export interface IpcErrorShape {
  code: IpcErrorCode;
  message: string;
}

export class IpcError extends Error implements IpcErrorShape {
  readonly code: IpcErrorCode;
  constructor(code: IpcErrorCode, message: string) {
    super(message);
    this.name = 'IpcError';
    this.code = code;
  }
}

export interface PixfectBridge {
  openImages(opts: { multi: boolean }): Promise<FilePayload[]>;
  readDroppedFile(path: string): Promise<FilePayload>;
  /** Reads again, from disk, the image a previous open/drop returned `token` for. */
  reloadFile(token: string): Promise<FilePayload>;
  /** Asks for a folder and lists its images, subfolders included; null if cancelled. */
  scanFolder(): Promise<FolderListing | null>;
  readClipboardImage(): Promise<Uint8Array | null>;
  openPalette(): Promise<FilePayload | null>;
  saveFile(opts: {
    suggestedName: string;
    filters: SaveFilter;
    bytes: Uint8Array;
    /** Reload token of an opened image: the dialog starts in its folder. */
    nextTo?: string | undefined;
  }): Promise<string | null>;
  /** `nextTo`: same as in saveFile. */
  saveMany(
    files: Array<{ name: string; bytes: Uint8Array }>,
    nextTo?: string,
  ): Promise<string[] | null>;
  getPrefs(): Promise<UiPrefs>;
  setPrefs(p: Partial<UiPrefs>): Promise<void>;
  /** Resolves the file-system path of a dropped File (Electron webUtils). */
  pathForFile(file: File): string;
}

export type BridgeMethod = Exclude<keyof PixfectBridge, 'pathForFile'>;

export const CHANNEL_PREFIX = 'pixfect:';

/** Envelope used over IPC so error codes survive serialization. */
export type IpcResult<T> = { ok: true; value: T } | { ok: false; error: IpcErrorShape };

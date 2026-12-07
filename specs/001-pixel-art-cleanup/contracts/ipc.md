# Contract: Preload Bridge (`window.pixfect`)

The renderer is sandboxed (`contextIsolation`, `sandbox`, no Node). All OS access goes through
this typed API exposed by `src/preload` via `contextBridge`, backed by `ipcMain.handle` in
`src/main`. No other channels exist. No network access anywhere (FR-023).

```ts
interface PixfectBridge {
  /** Native open dialog. Filters: png, jpg, jpeg, webp. multi=true for sets (FR-021).
   *  Each file carries an opaque `reloadToken` (never a path) for reloadFile. */
  openImages(opts: { multi: boolean }): Promise<Array<{ fileName: string; bytes: Uint8Array; reloadToken?: string }>>;

  /** Reads a dropped file by path (path comes from the drop event, validated in main). */
  readDroppedFile(path: string): Promise<{ fileName: string; bytes: Uint8Array; reloadToken?: string }>;

  /** Reads again from disk the image a previous open/drop returned `token` for (RELOAD).
   *  Main keeps the token → path map; unknown tokens fail with `not-found`. */
  reloadFile(token: string): Promise<{ fileName: string; bytes: Uint8Array; reloadToken?: string }>;

  /** Folder dialog, then the images of that folder and its subfolders (SCAN DIR), or null if
   *  cancelled. `name` is relative to the folder; `token` is read with reloadFile. */
  scanFolder(): Promise<{ folderName: string; files: Array<{ name: string; token: string }> } | null>;

  /** Clipboard image as PNG bytes, or null if the clipboard holds no image (FR-001). */
  readClipboardImage(): Promise<Uint8Array | null>;

  /** Open a palette file (.hex, .gpl, .png) (FR-009). */
  openPalette(): Promise<{ fileName: string; bytes: Uint8Array } | null>;

  /** Save dialog + write; returns saved path or null if cancelled (FR-018, FR-019).
   *  The dialog starts in the folder of the image whose reload token is `nextTo`, if given. */
  saveFile(opts: { suggestedName: string; filters: 'png'|'hex'|'gpl'; bytes: Uint8Array; nextTo?: string }): Promise<string | null>;

  /** Choose a folder and write several files (set export, FR-022). Never overwrites
   *  silently: conflicting names get a numeric suffix. Returns written paths. */
  saveMany(files: Array<{ name: string; bytes: Uint8Array }>, nextTo?: string): Promise<string[] | null>;

  /**
   * Small local UI preferences (zoom default, last export scale). The same file also holds
   * `lastDirectory` (last folder opened or saved in), used by main as the default folder of
   * open dialogs, and of save dialogs without `nextTo`; it is never returned to or settable by the renderer.
   */
  getPrefs(): Promise<UiPrefs>;
  setPrefs(p: Partial<UiPrefs>): Promise<void>;
}
```

## Rules

- Main validates every argument (types, sizes ≤ 50 MB, extensions) and rejects with a
  `{ code, message }` error; the renderer shows the message in the arcade dialog style.
- Absolute paths are never returned to the renderer except as the result of a user-initiated save.
- Export file names: `<basename>-pixfect.png`, `<basename>-pixfect-x<N>.png`,
  set export `<basename>-pixfect[-x<N>].png` per member.

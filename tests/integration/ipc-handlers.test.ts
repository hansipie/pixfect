import { describe, expect, it, vi } from 'vitest';
import { createHandlers, type MainDeps } from '../../src/main/ipc';
import { MAX_FILE_BYTES } from '../../src/shared/bridge';

function deps(overrides: Partial<MainDeps> = {}): MainDeps {
  const files = new Map<string, Uint8Array>([
    ['/img/a.png', new Uint8Array([1, 2, 3])],
    ['/img/b.jpg', new Uint8Array([4])],
    ['/img/notes.txt', new Uint8Array([5])],
    ['/pal/p.gpl', new Uint8Array([6])],
  ]);
  const written = new Map<string, Uint8Array>();
  return {
    showOpenDialog: vi.fn(async () => ({
      canceled: false,
      filePaths: ['/img/a.png', '/img/b.jpg'],
    })),
    showSaveDialog: vi.fn(async () => ({ canceled: false, filePath: '/out/x.png' })),
    showFolderDialog: vi.fn(async () => ({ canceled: false, filePaths: ['/out'] })),
    readFile: vi.fn(async (p: string) => {
      const f = files.get(p) ?? written.get(p);
      if (!f) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
      return f;
    }),
    fileSize: vi.fn(async (p: string) => (files.get(p) ?? written.get(p))?.length ?? 0),
    writeFile: vi.fn(async (p: string, b: Uint8Array) => {
      written.set(p, b);
    }),
    exists: vi.fn(async (p: string) => files.has(p) || written.has(p)),
    listImages: vi.fn(async () => ['a.png', 'sub/b.jpg']),
    readClipboardPng: vi.fn(() => new Uint8Array([9, 9])),
    prefsPath: '/cfg/prefs.json',
    ...overrides,
  };
}

describe('IPC handlers', () => {
  it('openImages returns names and bytes of the chosen files', async () => {
    const h = createHandlers(deps());
    const res = await h.openImages({ multi: true });
    expect(res).toEqual([
      { fileName: 'a.png', bytes: new Uint8Array([1, 2, 3]), reloadToken: expect.any(String) },
      { fileName: 'b.jpg', bytes: new Uint8Array([4]), reloadToken: expect.any(String) },
    ]);
  });

  it('reloadFile reads an opened image again from disk, without exposing its path', async () => {
    let bytes = new Uint8Array([1, 2, 3]);
    const h = createHandlers(
      deps({
        showOpenDialog: vi.fn(async () => ({ canceled: false, filePaths: ['/img/a.png'] })),
        readFile: vi.fn(async () => bytes),
        exists: vi.fn(async () => true),
        fileSize: vi.fn(async () => bytes.length),
      }),
    );
    const [opened] = await h.openImages({ multi: false });
    const token = opened?.reloadToken ?? '';
    expect(token).not.toContain('/img');
    bytes = new Uint8Array([7, 7]);
    await expect(h.reloadFile(token)).resolves.toEqual({
      fileName: 'a.png',
      bytes: new Uint8Array([7, 7]),
      reloadToken: token,
    });
  });

  it('reloadFile refuses unknown tokens', async () => {
    const h = createHandlers(deps());
    await expect(h.reloadFile('img-999')).rejects.toMatchObject({ code: 'not-found' });
    await expect(h.reloadFile(42 as unknown as string)).rejects.toMatchObject({
      code: 'invalid-argument',
    });
  });

  it('scanFolder lists images by relative name, and their tokens open them', async () => {
    const h = createHandlers(
      deps({ showFolderDialog: vi.fn(async () => ({ canceled: false, filePaths: ['/img'] })) }),
    );
    const scan = await h.scanFolder();
    expect(scan?.folderName).toBe('img');
    expect(scan?.files.map((f) => f.name)).toEqual(['a.png', 'sub/b.jpg']);
    const token = scan?.files[0]?.token ?? '';
    expect(token).not.toContain('img/');
    await expect(h.reloadFile(token)).resolves.toMatchObject({
      fileName: 'a.png',
      bytes: new Uint8Array([1, 2, 3]),
    });
  });

  it('scanFolder returns null when cancelled and reports an unreadable folder', async () => {
    const cancelled = createHandlers(
      deps({ showFolderDialog: vi.fn(async () => ({ canceled: true, filePaths: [] })) }),
    );
    expect(await cancelled.scanFolder()).toBeNull();
    const broken = createHandlers(
      deps({
        listImages: vi.fn(async () => {
          throw new Error('EACCES');
        }),
      }),
    );
    await expect(broken.scanFolder()).rejects.toMatchObject({ code: 'io' });
  });

  it('openImages returns an empty list when cancelled', async () => {
    const h = createHandlers(
      deps({ showOpenDialog: vi.fn(async () => ({ canceled: true, filePaths: [] })) }),
    );
    expect(await h.openImages({ multi: false })).toEqual([]);
  });

  it('rejects non-boolean arguments', async () => {
    const h = createHandlers(deps());
    await expect(
      h.openImages({ multi: 'yes' } as unknown as { multi: boolean }),
    ).rejects.toMatchObject({
      code: 'invalid-argument',
    });
  });

  it('readDroppedFile accepts supported extensions only', async () => {
    const h = createHandlers(deps());
    await expect(h.readDroppedFile('/img/a.png')).resolves.toEqual({
      fileName: 'a.png',
      bytes: new Uint8Array([1, 2, 3]),
      reloadToken: expect.any(String),
    });
    await expect(h.readDroppedFile('/img/notes.txt')).rejects.toMatchObject({
      code: 'unsupported',
    });
    await expect(h.readDroppedFile(42 as unknown as string)).rejects.toMatchObject({
      code: 'invalid-argument',
    });
  });

  it('enforces the 50 MB limit', async () => {
    const h = createHandlers(deps({ fileSize: vi.fn(async () => MAX_FILE_BYTES + 1) }));
    await expect(h.readDroppedFile('/img/a.png')).rejects.toMatchObject({ code: 'too-large' });
  });

  it('reports missing files as not-found', async () => {
    const h = createHandlers(deps());
    await expect(h.readDroppedFile('/img/missing.png')).rejects.toMatchObject({
      code: 'not-found',
    });
  });

  it('readClipboardImage returns PNG bytes or null', async () => {
    expect(await createHandlers(deps()).readClipboardImage()).toEqual(new Uint8Array([9, 9]));
    expect(
      await createHandlers(deps({ readClipboardPng: () => null })).readClipboardImage(),
    ).toBeNull();
  });

  it('openPalette returns the chosen palette file or null', async () => {
    const d = deps({
      showOpenDialog: vi.fn(async () => ({ canceled: false, filePaths: ['/pal/p.gpl'] })),
    });
    expect(await createHandlers(d).openPalette()).toEqual({
      fileName: 'p.gpl',
      bytes: new Uint8Array([6]),
    });
    const c = deps({ showOpenDialog: vi.fn(async () => ({ canceled: true, filePaths: [] })) });
    expect(await createHandlers(c).openPalette()).toBeNull();
  });

  it('saveFile writes the bytes to the chosen path', async () => {
    const d = deps();
    const path = await createHandlers(d).saveFile({
      suggestedName: 'x.png',
      filters: 'png',
      bytes: new Uint8Array([7]),
    });
    expect(path).toBe('/out/x.png');
    expect(d.writeFile).toHaveBeenCalledWith('/out/x.png', new Uint8Array([7]));
  });

  it('saveFile returns null when cancelled and validates the filter', async () => {
    const d = deps({ showSaveDialog: vi.fn(async () => ({ canceled: true })) });
    expect(
      await createHandlers(d).saveFile({
        suggestedName: 'x.png',
        filters: 'png',
        bytes: new Uint8Array(),
      }),
    ).toBeNull();
    await expect(
      createHandlers(deps()).saveFile({
        suggestedName: 'x',
        filters: 'exe' as 'png',
        bytes: new Uint8Array(),
      }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
  });

  it('prefs round-trip through the prefs file with defaults', async () => {
    const d = deps();
    const h = createHandlers(d);
    expect(await h.getPrefs()).toEqual({ defaultZoom: 'fit', lastExportScale: 8 });
    await h.setPrefs({ lastExportScale: 4 });
    expect(await h.getPrefs()).toEqual({ defaultZoom: 'fit', lastExportScale: 4 });
    await expect(h.setPrefs({ lastExportScale: 99 })).rejects.toMatchObject({
      code: 'invalid-argument',
    });
  });
});

describe('last opened directory', () => {
  it('dialogs start in the folder of the last opened image, even after a restart', async () => {
    const d = deps();
    await createHandlers(d).openImages({ multi: false });
    // A new handler set reads the remembered folder back from the prefs file.
    const again = createHandlers(d);
    await again.openImages({ multi: false });
    expect(d.showOpenDialog).toHaveBeenLastCalledWith(
      expect.objectContaining({ defaultPath: '/img' }),
    );
    await again.openPalette();
    expect(d.showOpenDialog).toHaveBeenLastCalledWith(
      expect.objectContaining({ defaultPath: '/img' }),
    );
    await again.saveFile({ suggestedName: 'x.png', filters: 'png', bytes: new Uint8Array([1]) });
    expect(d.showSaveDialog).toHaveBeenLastCalledWith(
      expect.objectContaining({ defaultPath: '/img/x.png' }),
    );
  });

  it('has no default folder before anything was opened', async () => {
    const d = deps();
    await createHandlers(d).openImages({ multi: false });
    expect(d.showOpenDialog).toHaveBeenCalledWith(
      expect.not.objectContaining({ defaultPath: expect.anything() }),
    );
  });

  it('remembers dropped files, saved files and export folders too', async () => {
    const d = deps();
    const h = createHandlers(d);
    await h.readDroppedFile('/pal/p.gpl').catch(() => undefined); // unsupported: not remembered
    await h.readDroppedFile('/img/a.png');
    await h.openPalette();
    expect(d.showOpenDialog).toHaveBeenLastCalledWith(
      expect.objectContaining({ defaultPath: '/img' }),
    );
    await h.saveFile({ suggestedName: 'x.png', filters: 'png', bytes: new Uint8Array([1]) });
    await h.saveMany([{ name: 'y.png', bytes: new Uint8Array([1]) }]);
    expect(d.showFolderDialog).toHaveBeenLastCalledWith({ defaultPath: '/out' });
  });

  it('is kept out of the prefs the renderer sees and survives setPrefs', async () => {
    const d = deps();
    const h = createHandlers(d);
    await h.openImages({ multi: false });
    await h.setPrefs({ lastExportScale: 4 });
    expect(await h.getPrefs()).toEqual({ defaultZoom: 'fit', lastExportScale: 4 });
    await h.openPalette();
    expect(d.showOpenDialog).toHaveBeenLastCalledWith(
      expect.objectContaining({ defaultPath: '/img' }),
    );
  });

  it('opens save dialogs in the folder of the given image, not the last folder', async () => {
    const d = deps({ listImages: vi.fn(async () => ['sub/b.jpg']) });
    const h = createHandlers(d);
    const scan = await h.scanFolder(); // the last folder is now /out
    const nextTo = scan?.files[0]?.token ?? '';
    const bytes = new Uint8Array([1]);
    const file = { suggestedName: 'b-pixfect.png', filters: 'png' as const, bytes };
    vi.mocked(d.showSaveDialog).mockResolvedValue({ canceled: false, filePath: '/else/x.png' });
    for (let i = 0; i < 2; i++) {
      await h.saveFile({ ...file, nextTo }); // the second time, the last folder is /else
      expect(d.showSaveDialog).toHaveBeenLastCalledWith(
        expect.objectContaining({ defaultPath: '/out/sub/b-pixfect.png' }),
      );
    }
    await h.saveMany([{ name: 'b.png', bytes }], nextTo);
    expect(d.showFolderDialog).toHaveBeenLastCalledWith({ defaultPath: '/out/sub' });
    await expect(h.saveFile({ ...file, nextTo: 42 as unknown as string })).rejects.toMatchObject({
      code: 'invalid-argument',
    });
  });

  it('ignores a malformed remembered folder', async () => {
    const d = deps({
      exists: vi.fn(async () => true),
      readFile: vi.fn(async () => new TextEncoder().encode('{"lastDirectory":42}')),
    });
    await createHandlers(d).openPalette();
    expect(d.showOpenDialog).toHaveBeenCalledWith(
      expect.not.objectContaining({ defaultPath: expect.anything() }),
    );
  });
});

import { describe, expect, it, vi } from 'vitest';
import { createHandlers, type MainDeps } from '../../src/main/ipc';

function deps(existing: string[]): { d: MainDeps; written: Map<string, Uint8Array> } {
  const written = new Map<string, Uint8Array>();
  const d: MainDeps = {
    showOpenDialog: vi.fn(),
    showSaveDialog: vi.fn(),
    showFolderDialog: vi.fn(async () => ({ canceled: false, filePaths: ['/out'] })),
    readFile: vi.fn(),
    fileSize: vi.fn(),
    writeFile: vi.fn(async (p: string, b: Uint8Array) => {
      written.set(p, b);
    }),
    exists: vi.fn(async (p: string) => existing.includes(p) || written.has(p)),
    listImages: vi.fn(async () => []),
    readClipboardPng: vi.fn(() => null),
    prefsPath: '/cfg/prefs.json',
  };
  return { d, written };
}

describe('saveMany', () => {
  it('writes every file into the chosen folder', async () => {
    const { d, written } = deps([]);
    const paths = await createHandlers(d).saveMany([
      { name: 'a-pixfect.png', bytes: new Uint8Array([1]) },
      { name: 'b-pixfect.png', bytes: new Uint8Array([2]) },
    ]);
    expect(paths).toEqual(['/out/a-pixfect.png', '/out/b-pixfect.png']);
    expect(written.get('/out/b-pixfect.png')).toEqual(new Uint8Array([2]));
  });

  it('never overwrites: existing and repeated names get numeric suffixes', async () => {
    const { d } = deps(['/out/a-pixfect.png']);
    const paths = await createHandlers(d).saveMany([
      { name: 'a-pixfect.png', bytes: new Uint8Array([1]) },
      { name: 'a-pixfect.png', bytes: new Uint8Array([2]) },
    ]);
    expect(paths).toEqual(['/out/a-pixfect-2.png', '/out/a-pixfect-3.png']);
  });

  it('strips directories from names and returns null when cancelled', async () => {
    const { d } = deps([]);
    expect(
      await createHandlers(d).saveMany([{ name: '../../evil.png', bytes: new Uint8Array() }]),
    ).toEqual(['/out/evil.png']);
    d.showFolderDialog = vi.fn(async () => ({ canceled: true, filePaths: [] }));
    expect(
      await createHandlers(d).saveMany([{ name: 'x.png', bytes: new Uint8Array() }]),
    ).toBeNull();
  });

  it('rejects an empty list', async () => {
    const { d } = deps([]);
    await expect(createHandlers(d).saveMany([])).rejects.toMatchObject({
      code: 'invalid-argument',
    });
  });
});

import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { formatReport, scanDirectory } from '../../src/cli/scanDirectory';

const SAMPLES = join(__dirname, '..', 'fixtures', 'samples');

describe('scanDirectory', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'pixfect-scan-'));
    mkdirSync(join(dir, 'sub'));
    mkdirSync(join(dir, '.hidden'));
  });

  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const add = (sample: string, target = sample) =>
    copyFileSync(join(SAMPLES, sample), join(dir, target));

  const scan = async () => {
    const entries = [];
    for await (const entry of scanDirectory(dir)) entries.push(entry);
    return entries;
  };

  it('classifies every image recursively, in path order', async () => {
    add('ai-knight.png');
    add('ai-slime-whitebg.jpg', join('sub', 'SLIME.JPG'));
    add('clean-16x16-x4.png');
    add('photo.jpg');
    add('corrupt.png');
    add('animated.gif');
    add('ai-knight.png', join('.hidden', 'skipped.png'));
    writeFileSync(join(dir, 'notes.txt'), 'not an image');

    const entries = await scan();
    expect(entries.map((e) => [e.file, e.status])).toEqual([
      ['ai-knight.png', 'repair'],
      ['animated.gif', 'unreadable'],
      ['clean-16x16-x4.png', 'ok'],
      ['corrupt.png', 'unreadable'],
      ['photo.jpg', 'uncertain'],
      [join('sub', 'SLIME.JPG'), 'repair'],
    ]);
  });

  it('trusts the content rather than the extension', async () => {
    add('photo.jpg', 'photo.png');
    expect((await scan())[0]?.status).toBe('uncertain');
  });

  it('reports WebP and truncated files instead of stopping', async () => {
    writeFileSync(join(dir, 'a.webp'), Buffer.from('RIFF\0\0\0\0WEBPVP8 \0\0\0\0', 'latin1'));
    writeFileSync(join(dir, 'b.png'), Buffer.from('89504e470d0a1a0a0000', 'hex'));
    const entries = await scan();
    expect(entries.map((e) => e.status)).toEqual(['unreadable', 'unreadable']);
    expect(entries[0]?.detail).toMatch(/webp/i);
  });

  it('rejects a missing directory', async () => {
    dir = join(dir, 'sub');
    rmSync(dir, { recursive: true });
    await expect(scan()).rejects.toThrow(/ENOENT/);
  });

  it('keeps only the repair list in the main output', async () => {
    add('ai-knight.png');
    add('clean-16x16.png');
    add('photo.jpg');
    const { repairs, notes } = formatReport(await scan());
    expect(repairs).toHaveLength(1);
    expect(repairs[0]).toMatch(/^ai-knight\.png\t/);
    expect(notes.join('\n')).toContain('photo.jpg');
    expect(notes.at(-1)).toBe('3 images: 1 to repair, 1 ok, 1 uncertain, 0 unreadable');
  });
});

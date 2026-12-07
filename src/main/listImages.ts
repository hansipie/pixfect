/** Lists the image files of a directory tree (SCAN DIR and the command line scan). */
import { readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { IMAGE_EXTENSIONS } from '../shared/bridge';

const EXTENSIONS = new Set<string>(IMAGE_EXTENSIONS.map((ext) => `.${ext}`));
const IGNORED_DIRECTORY = 'node_modules';

async function walk(root: string, parent: string): Promise<string[]> {
  const files: string[] = [];
  for (const item of await readdir(join(root, parent), { withFileTypes: true })) {
    const path = join(parent, item.name);
    if (item.isDirectory()) {
      if (item.name.startsWith('.') || item.name === IGNORED_DIRECTORY) continue;
      try {
        files.push(...(await walk(root, path)));
      } catch (err) {
        // A protected subfolder must not prevent scanning the others.
        console.warn('pixfect: skipping unreadable folder', path, err);
      }
    } else if (item.isFile() && EXTENSIONS.has(extname(item.name).toLowerCase())) {
      files.push(path);
    }
  }
  return files;
}

/** Paths relative to `root`, sorted. Hidden folders, node_modules and links are skipped. */
export async function listImages(root: string): Promise<string[]> {
  return (await walk(root, '')).sort();
}

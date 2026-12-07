/** Audits every image of a directory tree and formats the result. Never modifies the files. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { auditImage, type AuditIssue, type AuditStatus } from '../core/audit';
import { listImages } from '../main/listImages';
import { decodeImage } from './decode';

export interface ScanEntry {
  /** Path relative to the scanned directory. */
  file: string;
  status: AuditStatus | 'unreadable';
  detail: string;
}

const ISSUE_LABELS: Record<AuditIssue, string> = {
  'mixed-cells': 'several colors inside one pixel (blur, noise or compression)',
  'uneven-cells': 'pixels of different sizes',
  'semi-transparent': 'semi-transparent pixels',
};

async function scanFile(root: string, file: string): Promise<ScanEntry> {
  try {
    const { status, issues } = auditImage(decodeImage(await readFile(join(root, file))));
    const detail =
      status === 'uncertain'
        ? 'no reliable pixel grid (not pixel art, or too damaged)'
        : issues.map((issue) => ISSUE_LABELS[issue]).join(', ');
    return { file, status, detail };
  } catch (error) {
    // One bad file must not stop the scan: the reason is reported next to its name.
    const detail = error instanceof Error ? error.message : String(error);
    return { file, status: 'unreadable', detail };
  }
}

/** Yields one entry per image, in path order, as soon as it is analyzed. */
export async function* scanDirectory(root: string): AsyncGenerator<ScanEntry> {
  for (const file of await listImages(root)) yield await scanFile(root, file);
}

/** `repairs` is the requested list (file, tab, reason); `notes` is everything else worth knowing. */
export function formatReport(entries: ScanEntry[]): { repairs: string[]; notes: string[] } {
  const lines = (status: ScanEntry['status']) =>
    entries.filter((e) => e.status === status).map((e) => `${e.file}\t${e.detail}`);
  const repairs = lines('repair');
  const uncertain = lines('uncertain');
  const unreadable = lines('unreadable');
  const ok = entries.length - repairs.length - uncertain.length - unreadable.length;
  const section = (title: string, items: string[]) =>
    items.length > 0 ? ['', title, ...items.map((item) => `  ${item}`)] : [];
  return {
    repairs,
    notes: [
      ...section('Uncertain, check by eye:', uncertain),
      ...section('Unreadable or unsupported:', unreadable),
      '',
      `${entries.length} images: ${repairs.length} to repair, ${ok} ok, ${uncertain.length} uncertain, ${unreadable.length} unreadable`,
    ],
  };
}

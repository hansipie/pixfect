/**
 * Command line entry point: lists the images of a directory that should be repaired.
 * The list goes to stdout, so it can be redirected; everything else goes to stderr.
 * Usage: npm run --silent scan -- <directory>
 */
import { formatReport, scanDirectory, type ScanEntry } from './scanDirectory';

async function main(args: string[]): Promise<void> {
  const [directory] = args;
  if (args.length !== 1 || !directory) throw new Error('Usage: npm run scan -- <directory>');
  const entries: ScanEntry[] = [];
  for await (const entry of scanDirectory(directory)) {
    entries.push(entry);
    if (process.stderr.isTTY) process.stderr.write(`\r${entries.length} images analyzed`);
  }
  if (process.stderr.isTTY) process.stderr.write('\r\x1b[K');
  const { repairs, notes } = formatReport(entries);
  for (const line of repairs) console.log(line);
  for (const line of notes) console.error(line);
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

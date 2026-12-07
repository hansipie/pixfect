/** SCAN DIR: audits the images of a folder one by one and keeps the list of those to repair. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AuditIssue, AuditStatus } from '../../core/audit';
import type { PixfectBridge, ScannedFile } from '../../shared/bridge';
import type { WorkerClient } from '../worker/client';
import { LoadError, loadImageFile, type Codec } from './loadImage';

export interface RepairItem extends ScannedFile {
  issues: AuditIssue[];
}

export interface FolderScan {
  folderName: string;
  total: number;
  running: boolean;
  repairs: RepairItem[];
  /** Number of images analyzed so far, by outcome. */
  counts: Record<AuditStatus | 'unreadable', number>;
}

interface Deps {
  bridge: PixfectBridge;
  worker: WorkerClient;
  codec: Codec;
  onError: (err: unknown) => void;
}

type Outcome = { status: AuditStatus | 'unreadable'; issues: AuditIssue[] };

function addOutcome(scan: FolderScan, file: ScannedFile, { status, issues }: Outcome): FolderScan {
  return {
    ...scan,
    repairs: status === 'repair' ? [...scan.repairs, { ...file, issues }] : scan.repairs,
    counts: { ...scan.counts, [status]: scan.counts[status] + 1 },
  };
}

export function useFolderScan({ bridge, worker, codec, onError }: Deps) {
  const [scan, setScan] = useState<FolderScan | null>(null);
  /** Identifies the current run: a run stops as soon as this number changes. */
  const runId = useRef(0);

  const stop = useCallback(() => {
    runId.current += 1;
    setScan((s) => (s?.running ? { ...s, running: false } : s));
  }, []);

  const close = useCallback(() => {
    runId.current += 1;
    setScan(null);
  }, []);

  useEffect(
    () => () => {
      runId.current += 1;
    },
    [],
  );

  const start = useCallback(async () => {
    runId.current += 1;
    const run = runId.current;
    const stopped = () => runId.current !== run;

    /** Null when the run was stopped: the worker may then be busy with an opened image. */
    async function audit(file: ScannedFile): Promise<Outcome | null> {
      let pixels;
      try {
        pixels = (await loadImageFile(await bridge.reloadFile(file.token), codec)).pixels;
      } catch (err) {
        // Expected for corrupt, animated, oversized or deleted files: counted, not fatal.
        if (!(err instanceof LoadError)) console.warn('pixfect: could not scan', file.name, err);
        return { status: 'unreadable', issues: [] };
      }
      return stopped() ? null : worker.audit(pixels);
    }

    try {
      const folder = await bridge.scanFolder();
      if (!folder || stopped()) return;
      setScan({
        folderName: folder.folderName,
        total: folder.files.length,
        running: true,
        repairs: [],
        counts: { ok: 0, repair: 0, uncertain: 0, unreadable: 0 },
      });
      for (const file of folder.files) {
        const outcome = await audit(file);
        if (!outcome || stopped()) return;
        setScan((s) => s && addOutcome(s, file, outcome));
      }
      setScan((s) => s && { ...s, running: false });
    } catch (err) {
      if (stopped()) return;
      stop();
      onError(err);
    }
  }, [bridge, codec, onError, stop, worker]);

  return { scan, start, stop, close };
}

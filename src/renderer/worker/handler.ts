/** Worker-side message handling: keeps decoded sources and runs only the newest job (stale ones are dropped). */
import type { ImageAudit } from '../../core/audit';
import type { RgbaImage } from '../../core/image';
import type { ProcessingSettings } from '../../core/settings';
import type { Palette, ResultImage } from '../../core/types';
import type { SetResultPayload, WorkerRequest, WorkerResponse } from './protocol';

export interface LoadedSource {
  id: string;
  image: RgbaImage;
}

export interface WorkerOps {
  process(
    source: LoadedSource,
    settings: ProcessingSettings,
    palette: Palette | null,
    jobId: number,
  ): Promise<ResultImage> | ResultImage;
  processSet(
    sources: LoadedSource[],
    settings: ProcessingSettings,
    palette: Palette | null,
    jobId: number,
  ): Promise<SetResultPayload> | SetResultPayload;
  audit(image: RgbaImage): ImageAudit;
  /** Frees caches kept for a source when it is unloaded. */
  release?(sourceId: string): void;
}

type Job = Extract<WorkerRequest, { type: 'process' | 'process-set' | 'audit' }>;

function message(err: unknown): string {
  return err instanceof Error ? err.message : 'UNEXPECTED ERROR';
}

export function createWorkerHandler(
  post: (r: WorkerResponse) => void,
  ops: WorkerOps,
): (req: WorkerRequest) => void {
  const sources = new Map<string, LoadedSource>();
  let pending: Job | null = null;
  let running = false;

  async function runJob(job: Job): Promise<WorkerResponse> {
    if (job.type === 'audit')
      return { type: 'audit-result', jobId: job.jobId, result: ops.audit(job.image) };
    if (job.type === 'process') {
      const src = sources.get(job.sourceId);
      if (!src) return { type: 'error', jobId: job.jobId, message: 'IMAGE NOT LOADED' };
      return {
        type: 'result',
        jobId: job.jobId,
        result: await ops.process(src, job.settings, job.palette, job.jobId),
      };
    }
    const list = job.sourceIds.map((id) => sources.get(id));
    if (list.some((s) => !s))
      return { type: 'error', jobId: job.jobId, message: 'IMAGE NOT LOADED' };
    const result = await ops.processSet(
      list as LoadedSource[],
      job.settings,
      job.palette,
      job.jobId,
    );
    return { type: 'set-result', jobId: job.jobId, result };
  }

  async function drain(): Promise<void> {
    running = true;
    while (pending) {
      const job: Job = pending;
      pending = null;
      try {
        post(await runJob(job));
      } catch (err) {
        post({ type: 'error', jobId: job.jobId, message: message(err) });
      }
    }
    running = false;
  }

  return (req) => {
    switch (req.type) {
      case 'load':
        sources.set(req.sourceId, { id: req.sourceId, image: req.image });
        return;
      case 'unload':
        sources.delete(req.sourceId);
        ops.release?.(req.sourceId);
        return;
      default:
        pending = req;
        if (!running) setTimeout(() => void drain(), 0);
    }
  };
}

/** Renderer-side worker client: one outstanding job per channel; superseded jobs reject with StaleJobError. */
import type { ImageAudit } from '../../core/audit';
import type { RgbaImage } from '../../core/image';
import type { ProcessingSettings } from '../../core/settings';
import type { Palette, ResultImage } from '../../core/types';
import type { SetResultPayload, WorkerRequest, WorkerResponse } from './protocol';

export class StaleJobError extends Error {
  constructor() {
    super('STALE JOB');
    this.name = 'StaleJobError';
  }
}

export interface WorkerLike {
  postMessage(message: WorkerRequest, transfer?: Transferable[]): void;
  onmessage: ((e: MessageEvent<WorkerResponse>) => void) | null;
}

interface Pending {
  jobId: number;
  resolve: (v: never) => void;
  reject: (e: Error) => void;
}

export class WorkerClient {
  private nextJobId = 1;
  private pending: Pending | null = null;

  constructor(private readonly worker: WorkerLike) {
    worker.onmessage = (e) => this.onResponse(e.data);
  }

  load(sourceId: string, image: RgbaImage): void {
    // Copy so the caller keeps its pixels (the original stays visible in the ORIGINAL pane).
    const copy: RgbaImage = {
      width: image.width,
      height: image.height,
      data: new Uint8ClampedArray(image.data),
    };
    this.worker.postMessage({ type: 'load', sourceId, image: copy }, [copy.data.buffer]);
  }

  unload(sourceId: string): void {
    this.worker.postMessage({ type: 'unload', sourceId });
  }

  process(
    sourceId: string,
    settings: ProcessingSettings,
    palette: Palette | null,
  ): Promise<ResultImage> {
    return this.start((jobId) => ({ type: 'process', jobId, sourceId, settings, palette }));
  }

  processSet(
    sourceIds: string[],
    settings: ProcessingSettings,
    palette: Palette | null,
  ): Promise<SetResultPayload> {
    return this.start((jobId) => ({ type: 'process-set', jobId, sourceIds, settings, palette }));
  }

  /** Checks an image that is not loaded. Its pixels are moved to the worker, not copied. */
  audit(image: RgbaImage): Promise<ImageAudit> {
    return this.start((jobId) => ({ type: 'audit', jobId, image }), [image.data.buffer]);
  }

  private start<T>(
    build: (jobId: number) => WorkerRequest,
    transfer: Transferable[] = [],
  ): Promise<T> {
    this.pending?.reject(new StaleJobError());
    const jobId = this.nextJobId++;
    const promise = new Promise<T>((resolve, reject) => {
      this.pending = { jobId, resolve: resolve as (v: never) => void, reject };
    });
    this.worker.postMessage(build(jobId), transfer);
    return promise;
  }

  private onResponse(res: WorkerResponse): void {
    const p = this.pending;
    if (!p || p.jobId !== res.jobId) return;
    this.pending = null;
    if (res.type === 'error') p.reject(new Error(res.message));
    else p.resolve(res.result as never);
  }
}

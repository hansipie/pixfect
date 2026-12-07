import { describe, expect, it, vi } from 'vitest';
import { createWorkerHandler } from '../../../../src/renderer/worker/handler';
import { StaleJobError, WorkerClient } from '../../../../src/renderer/worker/client';
import type { WorkerRequest, WorkerResponse } from '../../../../src/renderer/worker/protocol';
import { createImage } from '../../../../src/core/image';
import { DEFAULT_SETTINGS } from '../../../../src/core/settings';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('worker handler', () => {
  it('processes only the latest pending job for a source', async () => {
    const post = vi.fn<(r: WorkerResponse) => void>();
    const run = vi.fn(async (_src, _settings, _palette, jobId: number) => ({ jobId }) as never);
    const handle = createWorkerHandler(post, { process: run, processSet: vi.fn(), audit: vi.fn() });
    handle({ type: 'load', sourceId: 's', image: createImage(2, 2) });
    handle({
      type: 'process',
      jobId: 1,
      sourceId: 's',
      settings: { ...DEFAULT_SETTINGS },
      palette: null,
    });
    handle({
      type: 'process',
      jobId: 2,
      sourceId: 's',
      settings: { ...DEFAULT_SETTINGS },
      palette: null,
    });
    await flush();
    await flush();
    expect(run).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ type: 'result', jobId: 2 }));
  });

  it('reports errors for unknown sources and failing jobs', async () => {
    const post = vi.fn<(r: WorkerResponse) => void>();
    const handle = createWorkerHandler(post, {
      process: vi.fn(async () => {
        throw new Error('BOOM');
      }),
      processSet: vi.fn(),
      audit: vi.fn(),
    });
    handle({
      type: 'process',
      jobId: 1,
      sourceId: 'missing',
      settings: { ...DEFAULT_SETTINGS },
      palette: null,
    });
    await flush();
    expect(post).toHaveBeenLastCalledWith({ type: 'error', jobId: 1, message: 'IMAGE NOT LOADED' });
    handle({ type: 'load', sourceId: 's', image: createImage(1, 1) });
    handle({
      type: 'process',
      jobId: 2,
      sourceId: 's',
      settings: { ...DEFAULT_SETTINGS },
      palette: null,
    });
    await flush();
    await flush();
    expect(post).toHaveBeenLastCalledWith({ type: 'error', jobId: 2, message: 'BOOM' });
  });

  it('audits an image without loading it', async () => {
    const post = vi.fn<(r: WorkerResponse) => void>();
    const result = { status: 'ok' as const, issues: [] };
    const audit = vi.fn(() => result);
    const handle = createWorkerHandler(post, { process: vi.fn(), processSet: vi.fn(), audit });
    const image = createImage(2, 2);
    handle({ type: 'audit', jobId: 1, image });
    await flush();
    await flush();
    expect(audit).toHaveBeenCalledWith(image);
    expect(post).toHaveBeenCalledWith({ type: 'audit-result', jobId: 1, result });
  });
});

describe('WorkerClient', () => {
  function fakeWorker() {
    const sent: WorkerRequest[] = [];
    const w = {
      onmessage: null as ((e: MessageEvent<WorkerResponse>) => void) | null,
      postMessage: (m: WorkerRequest) => sent.push(m),
      reply: (r: WorkerResponse) => w.onmessage?.({ data: r } as MessageEvent<WorkerResponse>),
      sent,
    };
    return w;
  }

  it('resolves the latest job and rejects superseded ones as stale', async () => {
    const w = fakeWorker();
    const client = new WorkerClient(w);
    client.load('s', createImage(1, 1));
    const first = client.process('s', { ...DEFAULT_SETTINGS }, null);
    const second = client.process('s', { ...DEFAULT_SETTINGS }, null);
    await expect(first).rejects.toBeInstanceOf(StaleJobError);
    const jobId = (w.sent[2] as { jobId: number }).jobId;
    w.reply({ type: 'result', jobId, result: { ok: true } as never });
    await expect(second).resolves.toEqual({ ok: true });
  });

  it('rejects with the worker error message', async () => {
    const w = fakeWorker();
    const client = new WorkerClient(w);
    const p = client.process('s', { ...DEFAULT_SETTINGS }, null);
    w.reply({ type: 'error', jobId: (w.sent[0] as { jobId: number }).jobId, message: 'NOPE' });
    await expect(p).rejects.toThrow('NOPE');
  });
});

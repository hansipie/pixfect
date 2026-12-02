/// <reference lib="webworker" />
/** Web Worker entry: runs the core pipeline off the UI thread. */
import { createWorkerHandler } from './handler';
import { workerOps } from './ops';
import type { WorkerResponse } from './protocol';

const scope = self as unknown as DedicatedWorkerGlobalScope;

const handle = createWorkerHandler((res: WorkerResponse) => {
  const transfer: Transferable[] = [];
  if (res.type === 'result') transfer.push(res.result.pixels.data.buffer);
  if (res.type === 'set-result')
    for (const r of res.result.results) transfer.push(r.pixels.data.buffer);
  scope.postMessage(res, transfer);
}, workerOps);

scope.onmessage = (e) => handle(e.data);

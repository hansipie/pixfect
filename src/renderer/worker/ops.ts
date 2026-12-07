/** Binds the worker to the core pipeline, keeping stage caches per loaded source. */
import { auditImage } from '../../core/audit';
import { emptyCache, process, type StageCache } from '../../core/pipeline';
import { processSet } from '../../core/set';
import type { PixelGrid } from '../../core/types';
import type { WorkerOps } from './handler';

const caches = new Map<string, StageCache>();
const setGrids = new Map<string, PixelGrid>();

export const workerOps: WorkerOps = {
  process(source, settings, palette) {
    const cache = caches.get(source.id) ?? emptyCache();
    const out = process(source.image, settings, { cache, palette, sourceId: source.id });
    caches.set(source.id, out.cache);
    return out.result;
  },
  processSet(sources, settings, palette) {
    return processSet(
      sources.map((s) => ({ id: s.id, image: s.image })),
      settings,
      { palette, gridCache: setGrids },
    );
  },
  audit: auditImage,
  release(id) {
    caches.delete(id);
    setGrids.delete(id);
  },
};

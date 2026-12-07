/** Messages exchanged between the renderer and the processing worker. */
import type { ImageAudit } from '../../core/audit';
import type { RgbaImage } from '../../core/image';
import type { ProcessingSettings } from '../../core/settings';
import type { Palette, ResultImage } from '../../core/types';

export type WorkerRequest =
  | { type: 'load'; sourceId: string; image: RgbaImage }
  | { type: 'unload'; sourceId: string }
  | { type: 'audit'; jobId: number; image: RgbaImage }
  | {
      type: 'process';
      jobId: number;
      sourceId: string;
      settings: ProcessingSettings;
      palette: Palette | null;
    }
  | {
      type: 'process-set';
      jobId: number;
      sourceIds: string[];
      settings: ProcessingSettings;
      palette: Palette | null;
    };

export interface SetResultPayload {
  palette: Palette;
  results: ResultImage[];
}

export type WorkerResponse =
  | { type: 'result'; jobId: number; result: ResultImage }
  | { type: 'set-result'; jobId: number; result: SetResultPayload }
  | { type: 'audit-result'; jobId: number; result: ImageAudit }
  | { type: 'error'; jobId: number; message: string };

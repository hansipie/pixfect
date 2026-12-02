/** Input limits for SourceImage.format / SourceImage.byteSize / RgbaImage size (FR-002, FR-025). */
import { MAX_DIMENSION } from '../image';
import type { SniffedFormat } from './sniff';

export const MAX_BYTES = 50 * 1024 * 1024;
export const SUPPORTED_FORMATS: ReadonlyArray<SniffedFormat> = ['png', 'jpeg', 'webp'];

export interface InputMeta {
  byteSize: number;
  width: number;
  height: number;
  format: SniffedFormat;
  animated: boolean;
}

export type ValidationReason = 'unsupported' | 'animated' | 'too-large' | 'corrupt';

export type ValidationResult =
  { ok: true } | { ok: false; reason: ValidationReason; message: string };

export function validateInput(meta: InputMeta): ValidationResult {
  if (meta.animated) {
    return {
      ok: false,
      reason: 'animated',
      message: 'ANIMATED FILES ARE NOT SUPPORTED - LOAD THE FRAMES AS A SET',
    };
  }
  if (!SUPPORTED_FORMATS.includes(meta.format)) {
    return {
      ok: false,
      reason: 'unsupported',
      message: 'UNSUPPORTED FILE - USE PNG, JPEG OR WEBP',
    };
  }
  if (meta.byteSize > MAX_BYTES) {
    return { ok: false, reason: 'too-large', message: 'FILE TOO LARGE - MAX 50 MB' };
  }
  if (meta.width < 1 || meta.height < 1) {
    return { ok: false, reason: 'corrupt', message: 'FILE IS CORRUPT OR EMPTY' };
  }
  if (meta.width > MAX_DIMENSION || meta.height > MAX_DIMENSION) {
    return { ok: false, reason: 'too-large', message: 'IMAGE TOO LARGE - MAX 4096X4096' };
  }
  return { ok: true };
}

/** Typed, user-presentable errors raised by the core library (uppercase for the arcade UI). */
export type PixfectErrorCode =
  'unsupported' | 'animated' | 'too-large' | 'corrupt' | 'invalid-parameter' | 'invalid-palette';

const DEFAULT_MESSAGES: Record<PixfectErrorCode, string> = {
  unsupported: 'UNSUPPORTED FILE - USE PNG, JPEG OR WEBP',
  animated: 'ANIMATED FILE - LOAD THE FRAMES AS A SET',
  'too-large': 'FILE TOO LARGE - MAX 4096X4096 AND 50 MB',
  corrupt: 'FILE IS CORRUPT OR UNREADABLE',
  'invalid-parameter': 'INVALID SETTING',
  'invalid-palette': 'INVALID PALETTE FILE',
};

export class PixfectError extends Error {
  readonly code: PixfectErrorCode;

  constructor(code: PixfectErrorCode, message?: string) {
    super(message ?? DEFAULT_MESSAGES[code]);
    this.name = 'PixfectError';
    this.code = code;
  }
}

export function isPixfectError(value: unknown): value is PixfectError {
  return value instanceof PixfectError;
}

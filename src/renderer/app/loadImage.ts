/** Turns file bytes into a validated SourceImage (FR-001/FR-002/FR-025), or a user-facing LoadError. */
import { sniffFormat } from '../../core/input/sniff';
import { validateInput, type ValidationReason } from '../../core/input/validate';
import { isPixfectError } from '../../core/errors';
import type { RgbaImage } from '../../core/image';
import type { SourceImage } from '../../core/types';
import type { FilePayload } from '../../shared/bridge';

export interface Codec {
  decode(bytes: Uint8Array): Promise<RgbaImage>;
  encode(img: RgbaImage): Promise<Uint8Array>;
}

const TITLES: Record<ValidationReason, string> = {
  unsupported: 'UNSUPPORTED',
  animated: 'ANIMATED FILE',
  'too-large': 'TOO LARGE',
  corrupt: 'CORRUPT FILE',
};

export class LoadError extends Error {
  constructor(
    readonly title: string,
    message: string,
    readonly reason: ValidationReason,
  ) {
    super(message);
    this.name = 'LoadError';
  }
}

let counter = 0;
export function newSourceId(): string {
  counter += 1;
  return `src-${Date.now().toString(36)}-${counter}`;
}

export async function loadImageFile(
  payload: FilePayload,
  codec: Codec,
  id = newSourceId(),
): Promise<SourceImage> {
  const { format, animated } = sniffFormat(payload.bytes);
  const pre = validateInput({
    byteSize: payload.bytes.length,
    width: 1,
    height: 1,
    format,
    animated,
  });
  if (!pre.ok) throw new LoadError(TITLES[pre.reason], pre.message, pre.reason);
  let pixels: RgbaImage;
  try {
    pixels = await codec.decode(payload.bytes);
  } catch (err) {
    if (isPixfectError(err) && err.code === 'too-large')
      throw new LoadError(TITLES['too-large'], err.message, 'too-large');
    throw new LoadError(TITLES.corrupt, 'FILE IS CORRUPT OR UNREADABLE', 'corrupt');
  }
  const post = validateInput({
    byteSize: payload.bytes.length,
    width: pixels.width,
    height: pixels.height,
    format,
    animated,
  });
  if (!post.ok) throw new LoadError(TITLES[post.reason], post.message, post.reason);
  return {
    id,
    fileName: payload.fileName,
    format: format as SourceImage['format'],
    byteSize: payload.bytes.length,
    pixels,
  };
}

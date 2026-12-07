import { vi } from 'vitest';
import type { PixfectBridge } from '../../../src/shared/bridge';
import { createImage, type RgbaImage } from '../../../src/core/image';
import type { ResultImage } from '../../../src/core/types';
import type { Codec } from '../../../src/renderer/app/loadImage';

export const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0, 0, 0, 0,
]);

export function fakeBridge(overrides: Partial<PixfectBridge> = {}): PixfectBridge {
  return {
    openImages: vi.fn(async () => [{ fileName: 'knight.png', bytes: PNG_BYTES }]),
    readDroppedFile: vi.fn(async () => ({ fileName: 'dropped.png', bytes: PNG_BYTES })),
    reloadFile: vi.fn(async (token: string) => ({
      fileName: 'knight.png',
      bytes: PNG_BYTES,
      reloadToken: token,
    })),
    scanFolder: vi.fn(async () => null),
    readClipboardImage: vi.fn(async () => PNG_BYTES),
    openPalette: vi.fn(async () => null),
    saveFile: vi.fn(async () => '/out/knight-pixfect.png'),
    saveMany: vi.fn(async () => ['/out/a.png']),
    getPrefs: vi.fn(async () => ({ defaultZoom: 'fit' as const, lastExportScale: 8 })),
    setPrefs: vi.fn(async () => undefined),
    pathForFile: vi.fn(() => '/tmp/dropped.png'),
    ...overrides,
  };
}

export function fakeCodec(image: RgbaImage = createImage(16, 16)): Codec {
  return {
    decode: vi.fn(async () => image),
    encode: vi.fn(async (img: RgbaImage) => new Uint8Array([img.width, img.height])),
  };
}

export function fakeResult(overrides: Partial<ResultImage> = {}): ResultImage {
  return {
    sourceId: 's1',
    grid: {
      cellWidth: 8.4,
      cellHeight: 8.4,
      offsetX: 0,
      offsetY: 0,
      cutsX: [0, 8, 17],
      cutsY: [0, 8, 17],
      confidence: 0.9,
      source: 'auto',
      logicalWidth: 64,
      logicalHeight: 64,
    },
    palette: {
      id: 'auto',
      name: 'AUTO',
      kind: 'auto',
      colors: [{ r: 255, g: 0, b: 0 }],
      maxColors: 32,
      locked: false,
    },
    pixels: createImage(64, 64),
    stats: { colorCount: 16, transparentCount: 0, strayRemoved: 0 },
    ...overrides,
  };
}

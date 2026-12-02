import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => cleanup());

// jsdom has no canvas: provide a minimal 2D context stub so components can render.
const ctxStub = {
  putImageData: () => undefined,
  drawImage: () => undefined,
  clearRect: () => undefined,
  imageSmoothingEnabled: false,
};
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  value: () => ctxStub,
  configurable: true,
});
if (typeof globalThis.ImageData === 'undefined') {
  class ImageDataStub {
    constructor(
      readonly data: Uint8ClampedArray,
      readonly width: number,
      readonly height: number,
    ) {}
  }
  Object.defineProperty(globalThis, 'ImageData', { value: ImageDataStub, configurable: true });
}

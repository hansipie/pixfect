/// <reference types="vite/client" />
import type { PixfectBridge } from '../shared/bridge';

declare global {
  /** package.json version, injected at build time (electron.vite.config.ts / vitest.config.ts). */
  const __APP_VERSION__: string;

  interface Window {
    pixfect: PixfectBridge;
  }
}

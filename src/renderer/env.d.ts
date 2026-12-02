/// <reference types="vite/client" />
import type { PixfectBridge } from '../shared/bridge';

declare global {
  interface Window {
    pixfect: PixfectBridge;
  }
}

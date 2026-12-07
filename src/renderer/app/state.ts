/** App state machine: idle → decoding → processing → ready | error (data-model.md › Processing job state). */
import { DEFAULT_SETTINGS, resetSettings, type ProcessingSettings } from '../../core/settings';
import type { PixelGrid, ResultImage, SourceImage } from '../../core/types';

export type Status = 'idle' | 'decoding' | 'processing' | 'ready' | 'error';

export interface DialogSpec {
  title: string;
  message: string;
  /** Optional extra choice shown before OK (e.g. "LOAD AS SET"). */
  action?: { label: string; run: () => void };
}

export interface AppState {
  status: Status;
  source: SourceImage | null;
  result: ResultImage | null;
  settings: ProcessingSettings;
  dialog: DialogSpec | null;
  /** Last automatically detected grid, the starting point for manual tuning. */
  autoGrid: PixelGrid | null;
}

export type Action =
  | { type: 'load-start' }
  | { type: 'load-ok'; source: SourceImage }
  /** Same image read again from disk: settings (grid, palette...) are kept. */
  | { type: 'reload-ok'; source: SourceImage }
  | { type: 'load-fail'; title: string; message: string; action?: DialogSpec['action'] }
  | { type: 'process-start' }
  | { type: 'process-ok'; result: ResultImage }
  | { type: 'process-fail'; message: string }
  | { type: 'update-settings'; patch: Partial<ProcessingSettings> }
  | { type: 'reset-settings' }
  | { type: 'show-dialog'; dialog: DialogSpec }
  | { type: 'close-dialog' }
  | { type: 'close-image' }
  | { type: 'show-member'; source: SourceImage; result: ResultImage | null };

export function initialState(): AppState {
  return {
    status: 'idle',
    source: null,
    result: null,
    settings: { ...DEFAULT_SETTINGS },
    dialog: null,
    autoGrid: null,
  };
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'load-start':
      return { ...state, status: 'decoding' };
    case 'load-ok':
      return {
        ...state,
        status: 'processing',
        source: action.source,
        result: null,
        settings: resetSettings(),
        autoGrid: null,
      };
    case 'reload-ok':
      return {
        ...state,
        status: 'processing',
        source: action.source,
        result: null,
        autoGrid: null,
      };
    case 'load-fail': {
      const dialog: DialogSpec = { title: action.title, message: action.message };
      if (action.action) dialog.action = action.action;
      return {
        ...state,
        status: state.source ? (state.result ? 'ready' : 'processing') : 'idle',
        dialog,
      };
    }
    case 'process-start':
      return { ...state, status: 'processing' };
    case 'process-ok':
      return {
        ...state,
        status: 'ready',
        result: action.result,
        autoGrid: action.result.grid.source === 'auto' ? action.result.grid : state.autoGrid,
      };
    case 'process-fail':
      return { ...state, status: 'error', dialog: { title: 'GAME OVER', message: action.message } };
    case 'update-settings':
      return {
        ...state,
        status: state.source ? 'processing' : state.status,
        settings: { ...state.settings, ...action.patch },
      };
    case 'reset-settings':
      return {
        ...state,
        status: state.source ? 'processing' : state.status,
        settings: resetSettings(),
      };
    case 'show-dialog':
      return { ...state, dialog: action.dialog };
    case 'close-dialog':
      return { ...state, dialog: null };
    case 'show-member':
      return {
        ...state,
        source: action.source,
        result: action.result,
        status: action.result ? 'ready' : 'processing',
      };
    case 'close-image':
      return { ...initialState(), dialog: state.dialog };
  }
}

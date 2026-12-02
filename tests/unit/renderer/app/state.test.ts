import { describe, expect, it } from 'vitest';
import { initialState, reducer } from '../../../../src/renderer/app/state';
import { createImage } from '../../../../src/core/image';
import { DEFAULT_SETTINGS } from '../../../../src/core/settings';
import type { ResultImage, SourceImage } from '../../../../src/core/types';

const source: SourceImage = {
  id: 's1',
  fileName: 'a.png',
  format: 'png',
  byteSize: 10,
  pixels: createImage(4, 4),
};
const result = {
  sourceId: 's1',
  grid: { source: 'auto' },
  stats: { colorCount: 2 },
} as unknown as ResultImage;

describe('app state reducer', () => {
  it('follows idle → decoding → processing → ready', () => {
    let s = reducer(initialState(), { type: 'load-start' });
    expect(s.status).toBe('decoding');
    s = reducer(s, { type: 'load-ok', source });
    expect(s.status).toBe('processing');
    expect(s.source).toBe(source);
    s = reducer(s, { type: 'process-ok', result });
    expect(s.status).toBe('ready');
    expect(s.result).toBe(result);
  });

  it('keeps the previous image when a new load fails and shows the error', () => {
    let s = reducer(initialState(), { type: 'load-ok', source });
    s = reducer(s, { type: 'process-ok', result });
    s = reducer(s, { type: 'load-start' });
    s = reducer(s, { type: 'load-fail', title: 'OOPS', message: 'BAD FILE' });
    expect(s.source).toBe(source);
    expect(s.dialog).toMatchObject({ title: 'OOPS', message: 'BAD FILE' });
    expect(s.status).toBe('ready');
    s = reducer(s, { type: 'close-dialog' });
    expect(s.dialog).toBeNull();
  });

  it('goes back to idle when loading fails without an image', () => {
    const s = reducer(reducer(initialState(), { type: 'load-start' }), {
      type: 'load-fail',
      title: 'X',
      message: 'Y',
    });
    expect(s.status).toBe('idle');
  });

  it('records processing errors', () => {
    let s = reducer(initialState(), { type: 'load-ok', source });
    s = reducer(s, { type: 'process-fail', message: 'BROKEN' });
    expect(s.status).toBe('error');
    expect(s.dialog?.message).toBe('BROKEN');
  });

  it('updates and resets settings, marking processing', () => {
    let s = reducer(initialState(), { type: 'load-ok', source });
    s = reducer(s, { type: 'process-ok', result });
    s = reducer(s, { type: 'update-settings', patch: { maxColors: 8 } });
    expect(s.settings.maxColors).toBe(8);
    expect(s.status).toBe('processing');
    s = reducer(s, { type: 'reset-settings' });
    expect(s.settings).toEqual(DEFAULT_SETTINGS);
  });

  it('remembers the last automatic grid', () => {
    const auto = { ...result, grid: { source: 'auto' } } as unknown as ResultImage;
    const manual = { ...result, grid: { source: 'manual' } } as unknown as ResultImage;
    let s = reducer(initialState(), { type: 'load-ok', source });
    s = reducer(s, { type: 'process-ok', result: auto });
    s = reducer(s, { type: 'process-ok', result: manual });
    expect(s.autoGrid).toBe(auto.grid);
    s = reducer(s, { type: 'load-ok', source });
    expect(s.autoGrid).toBeNull();
  });

  it('closes the image and returns to the title screen', () => {
    let s = reducer(initialState(), { type: 'load-ok', source });
    s = reducer(s, { type: 'close-image' });
    expect(s.source).toBeNull();
    expect(s.result).toBeNull();
    expect(s.status).toBe('idle');
  });
});

import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SetStrip } from '../../../../src/renderer/components/SetStrip';
import { setReducer, initialSetState } from '../../../../src/renderer/app/setState';
import { App } from '../../../../src/renderer/app/App';
import { createImage } from '../../../../src/core/image';
import type { SourceImage } from '../../../../src/core/types';
import type { WorkerClient } from '../../../../src/renderer/worker/client';
import { fakeBridge, fakeCodec, fakeResult, PNG_BYTES } from '../fakes';

const member = (id: string): SourceImage => ({
  id,
  fileName: `${id}.png`,
  format: 'png',
  byteSize: 1,
  pixels: createImage(4, 4),
});

describe('SetStrip', () => {
  it('shows one thumbnail per member, the count and the active member', () => {
    const onSelect = vi.fn();
    render(
      <SetStrip
        members={[member('a'), member('b'), member('c')]}
        activeId="b"
        onSelect={onSelect}
      />,
    );
    expect(screen.getByTestId('set-strip')).toHaveTextContent('SET 3 IMAGES');
    expect(screen.getAllByTestId(/^set-thumb-/)).toHaveLength(3);
    expect(screen.getByTestId('set-thumb-b')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('set-thumb-c'));
    expect(onSelect).toHaveBeenCalledWith('c');
  });
});

describe('set state', () => {
  it('holds members, the active member and per-member results', () => {
    let s = setReducer(initialSetState(), {
      type: 'set-loaded',
      members: [member('a'), member('b')],
    });
    expect(s.activeId).toBe('a');
    s = setReducer(s, { type: 'set-select', id: 'b' });
    expect(s.activeId).toBe('b');
    const r = fakeResult({ sourceId: 'b' });
    s = setReducer(s, { type: 'set-results', results: [fakeResult({ sourceId: 'a' }), r] });
    expect(s.results.get('b')).toBe(r);
    s = setReducer(s, { type: 'set-select', id: 'zzz' });
    expect(s.activeId).toBe('b');
    expect(setReducer(s, { type: 'set-clear' }).members).toEqual([]);
  });
});

describe('App (US3 flow)', () => {
  function fakeWorker(): WorkerClient {
    return {
      load: vi.fn(),
      unload: vi.fn(),
      process: vi.fn(async () => fakeResult()),
      processSet: vi.fn(async (ids: string[]) => ({
        palette: fakeResult().palette,
        results: ids.map((id) => fakeResult({ sourceId: id })),
      })),
    } as unknown as WorkerClient;
  }

  it('opens a set, processes it as one job and exports all members', async () => {
    const bridge = fakeBridge({
      openImages: vi.fn(async () => [
        { fileName: 'one.png', bytes: PNG_BYTES, reloadToken: 'img-1' },
        { fileName: 'two.png', bytes: PNG_BYTES },
        { fileName: 'three.png', bytes: PNG_BYTES },
      ]),
    });
    const worker = fakeWorker();
    render(<App bridge={bridge} worker={worker} codec={fakeCodec()} />);
    fireEvent.click(screen.getByTestId('menu-set'));
    await waitFor(() => expect(screen.getByTestId('set-strip')).toHaveTextContent('SET 3 IMAGES'));
    expect(bridge.openImages).toHaveBeenCalledWith({ multi: true });
    await waitFor(() => expect(worker.processSet).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId('export-all')).not.toBeDisabled());
    fireEvent.click(
      screen.getByTestId(
        'set-thumb-' + (worker.load as ReturnType<typeof vi.fn>).mock.calls[1]![0],
      ),
    );
    expect(screen.getByTestId('workspace')).toHaveAttribute('data-file', 'two.png');
    fireEvent.click(screen.getByTestId('export-all'));
    await waitFor(() => expect(bridge.saveMany).toHaveBeenCalledWith(expect.any(Array), 'img-1'));
    const files = (bridge.saveMany as ReturnType<typeof vi.fn>).mock.calls[0]![0] as Array<{
      name: string;
    }>;
    expect(files.map((f) => f.name)).toEqual([
      'one-pixfect.png',
      'two-pixfect.png',
      'three-pixfect.png',
    ]);
    expect(worker.process).not.toHaveBeenCalled();
  });

  it('opens a single image normally when only one file is chosen for a set', async () => {
    const bridge = fakeBridge();
    render(<App bridge={bridge} worker={fakeWorker()} codec={fakeCodec()} />);
    fireEvent.click(screen.getByTestId('menu-set'));
    await waitFor(() => expect(screen.getByTestId('workspace')).toBeInTheDocument());
    expect(screen.queryByTestId('set-strip')).toBeNull();
  });

  it('offers LOAD AS SET when an animated file is opened', async () => {
    const gif = new Uint8Array([
      ...new TextEncoder().encode('GIF89a'),
      1,
      0,
      1,
      0,
      0,
      0,
      0,
      0x2c,
      0,
      0,
      0,
      0,
      1,
      0,
      1,
      0,
      0,
      2,
      1,
      0,
      0,
      0x2c,
      0,
      0,
      0,
      0,
      1,
      0,
      1,
      0,
      0,
      2,
      1,
      0,
      0,
      0x3b,
    ]);
    const openImages = vi
      .fn()
      .mockResolvedValueOnce([{ fileName: 'anim.gif', bytes: gif }])
      .mockResolvedValueOnce([
        { fileName: 'a.png', bytes: PNG_BYTES },
        { fileName: 'b.png', bytes: PNG_BYTES },
      ]);
    render(<App bridge={fakeBridge({ openImages })} worker={fakeWorker()} codec={fakeCodec()} />);
    fireEvent.click(screen.getByTestId('menu-open'));
    await waitFor(() => expect(screen.getByTestId('dialog')).toHaveTextContent('ANIMATED'));
    fireEvent.click(screen.getByTestId('dialog-choice-load-as-set'));
    await waitFor(() => expect(screen.getByTestId('set-strip')).toHaveTextContent('SET 2 IMAGES'));
    expect(openImages).toHaveBeenLastCalledWith({ multi: true });
  });
});

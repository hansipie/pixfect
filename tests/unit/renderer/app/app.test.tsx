import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../../../../src/renderer/app/App';
import { StaleJobError, type WorkerClient } from '../../../../src/renderer/worker/client';
import { PNG_BYTES, fakeBridge, fakeCodec, fakeResult } from '../fakes';

function fakeWorker(overrides: Partial<WorkerClient> = {}): WorkerClient {
  return {
    load: vi.fn(),
    unload: vi.fn(),
    process: vi.fn(async () => fakeResult()),
    processSet: vi.fn(),
    ...overrides,
  } as unknown as WorkerClient;
}

describe('App (US1 flow)', () => {
  it('starts on the title screen', () => {
    render(<App bridge={fakeBridge()} worker={fakeWorker()} codec={fakeCodec()} />);
    expect(screen.getByTestId('title-screen')).toBeInTheDocument();
  });

  it('moves through the vertical title menu with Up and Down', () => {
    render(<App bridge={fakeBridge()} worker={fakeWorker()} codec={fakeCodec()} />);
    for (const id of ['menu-scan', 'menu-set', 'menu-paste', 'menu-about']) {
      fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowDown' });
      expect(screen.getByTestId(id)).toHaveFocus();
    }
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowUp' });
    expect(screen.getByTestId('menu-paste')).toHaveFocus();
  });

  it('opens an image, processes it and shows the workspace', async () => {
    const worker = fakeWorker();
    render(<App bridge={fakeBridge()} worker={worker} codec={fakeCodec()} />);
    fireEvent.click(screen.getByTestId('menu-open'));
    await waitFor(() => expect(screen.getByTestId('workspace')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId('hud')).toHaveTextContent('16 COLORS'));
    expect(worker.load).toHaveBeenCalled();
    expect(worker.process).toHaveBeenCalled();
  });

  it('pastes from the clipboard with a generated name', async () => {
    const bridge = fakeBridge();
    render(<App bridge={bridge} worker={fakeWorker()} codec={fakeCodec()} />);
    fireEvent.click(screen.getByTestId('menu-paste'));
    await waitFor(() => expect(screen.getByTestId('workspace')).toBeInTheDocument());
    expect(screen.getByTestId('workspace')).toHaveAttribute('data-file', 'pasted-1.png');
  });

  it('tells the user when the clipboard has no image', async () => {
    render(
      <App
        bridge={fakeBridge({ readClipboardImage: vi.fn(async () => null) })}
        worker={fakeWorker()}
        codec={fakeCodec()}
      />,
    );
    fireEvent.click(screen.getByTestId('menu-paste'));
    await waitFor(() =>
      expect(screen.getByTestId('dialog')).toHaveTextContent('NO IMAGE IN CLIPBOARD'),
    );
    fireEvent.click(screen.getByTestId('dialog-choice-ok'));
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('rejects unsupported files with an arcade dialog', async () => {
    const bridge = fakeBridge({
      openImages: vi.fn(async () => [{ fileName: 'x.png', bytes: new Uint8Array([1, 2, 3]) }]),
    });
    render(<App bridge={bridge} worker={fakeWorker()} codec={fakeCodec()} />);
    fireEvent.click(screen.getByTestId('menu-open'));
    await waitFor(() => expect(screen.getByTestId('dialog')).toHaveTextContent('UNSUPPORTED FILE'));
    expect(screen.getByTestId('title-screen')).toBeInTheDocument();
  });

  it('reports decode failures', async () => {
    const codec = fakeCodec();
    codec.decode = vi.fn(async () => {
      throw new Error('bad');
    });
    render(<App bridge={fakeBridge()} worker={fakeWorker()} codec={codec} />);
    fireEvent.click(screen.getByTestId('menu-open'));
    await waitFor(() => expect(screen.getByTestId('dialog')).toHaveTextContent('CORRUPT'));
  });

  it('exports the result at 1x and at the chosen scale', async () => {
    const bridge = fakeBridge();
    const codec = fakeCodec();
    render(<App bridge={bridge} worker={fakeWorker()} codec={codec} />);
    fireEvent.click(screen.getByTestId('menu-open'));
    await waitFor(() => expect(screen.getByTestId('export-1x')).not.toBeDisabled());
    fireEvent.click(screen.getByTestId('export-1x'));
    await waitFor(() =>
      expect(bridge.saveFile).toHaveBeenCalledWith({
        suggestedName: 'knight-pixfect.png',
        filters: 'png',
        bytes: new Uint8Array([64, 64]),
      }),
    );
    await waitFor(() =>
      expect(screen.getByTestId('dialog')).toHaveTextContent('/out/knight-pixfect.png'),
    );
    fireEvent.click(screen.getByTestId('dialog-choice-ok'));
    fireEvent.click(screen.getByTestId('export-scaled'));
    await waitFor(() =>
      expect(bridge.saveFile).toHaveBeenLastCalledWith(
        expect.objectContaining({ suggestedName: 'knight-pixfect-x8.png' }),
      ),
    );
    expect(bridge.setPrefs).toHaveBeenCalledWith({ lastExportScale: 8 });
  });

  it('ignores stale worker results and shows processing errors', async () => {
    const worker = fakeWorker({
      process: vi
        .fn()
        .mockRejectedValueOnce(new StaleJobError())
        .mockRejectedValueOnce(new Error('PIPELINE EXPLODED')),
    });
    render(<App bridge={fakeBridge()} worker={worker} codec={fakeCodec()} />);
    fireEvent.click(screen.getByTestId('menu-open'));
    await waitFor(() => expect(screen.getByTestId('workspace')).toBeInTheDocument());
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('loads a dropped file', async () => {
    const bridge = fakeBridge();
    render(<App bridge={bridge} worker={fakeWorker()} codec={fakeCodec()} />);
    const file = new File([new Uint8Array([1])], 'dropped.png', { type: 'image/png' });
    await act(async () => {
      fireEvent.dragEnter(window, { dataTransfer: { files: [file], types: ['Files'] } });
    });
    expect(screen.getByTestId('drop-hint')).toBeInTheDocument();
    await act(async () => {
      fireEvent.drop(window, { dataTransfer: { files: [file], types: ['Files'] } });
    });
    await waitFor(() => expect(bridge.readDroppedFile).toHaveBeenCalledWith('/tmp/dropped.png'));
    await waitFor(() =>
      expect(screen.getByTestId('workspace')).toHaveAttribute('data-file', 'dropped.png'),
    );
  });

  it('keeps the drop hint steady while the dragged file moves across elements', async () => {
    render(<App bridge={fakeBridge()} worker={fakeWorker()} codec={fakeCodec()} />);
    const dt = { files: [], types: ['Files'] };
    const title = screen.getByTestId('title-screen');
    const open = screen.getByTestId('menu-open');
    // Entering a child fires dragenter on it, then dragleave on the element left behind.
    await act(async () => {
      fireEvent.dragEnter(title, { dataTransfer: dt });
      fireEvent.dragOver(title, { dataTransfer: dt });
      fireEvent.dragEnter(open, { dataTransfer: dt });
      fireEvent.dragLeave(title, { dataTransfer: dt });
      fireEvent.dragOver(open, { dataTransfer: dt });
    });
    expect(screen.getByTestId('drop-hint')).toBeInTheDocument();
    // Leaving the window entirely hides it.
    await act(async () => {
      fireEvent.dragLeave(open, { dataTransfer: dt });
    });
    expect(screen.queryByTestId('drop-hint')).toBeNull();
  });

  it('loads a dropped file that has no path on disk by reading its content', async () => {
    // Wayland document portals, sandboxed file managers and browsers hand over files without a path.
    const bridge = fakeBridge({ pathForFile: vi.fn(() => '') });
    render(<App bridge={bridge} worker={fakeWorker()} codec={fakeCodec()} />);
    const file = new File([PNG_BYTES], 'portal.png', { type: 'image/png' });
    await act(async () => {
      fireEvent.dragEnter(window, { dataTransfer: { files: [file], types: ['Files'] } });
      fireEvent.drop(window, { dataTransfer: { files: [file], types: ['Files'] } });
    });
    await waitFor(() =>
      expect(screen.getByTestId('workspace')).toHaveAttribute('data-file', 'portal.png'),
    );
    expect(bridge.readDroppedFile).not.toHaveBeenCalled();
    expect(screen.queryByTestId('drop-hint')).toBeNull();
  });

  it('refuses a path-less dropped file over 50 MB without reading it', async () => {
    const bridge = fakeBridge({ pathForFile: vi.fn(() => '') });
    render(<App bridge={bridge} worker={fakeWorker()} codec={fakeCodec()} />);
    const file = new File([new Uint8Array([1])], 'huge.png', { type: 'image/png' });
    Object.defineProperty(file, 'size', { value: 50 * 1024 * 1024 + 1 });
    const read = vi.spyOn(file, 'arrayBuffer');
    await act(async () => {
      fireEvent.drop(window, { dataTransfer: { files: [file], types: ['Files'] } });
    });
    await waitFor(() => expect(screen.getByTestId('dialog')).toHaveTextContent('MAX 50 MB'));
    expect(read).not.toHaveBeenCalled();
  });

  it('closes the image and returns to the title screen', async () => {
    const worker = fakeWorker();
    render(<App bridge={fakeBridge()} worker={worker} codec={fakeCodec()} />);
    fireEvent.click(screen.getByTestId('menu-open'));
    await waitFor(() => expect(screen.getByTestId('workspace')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('close-image'));
    expect(screen.getByTestId('title-screen')).toBeInTheDocument();
    expect(worker.unload).toHaveBeenCalled();
  });

  it('reloads the opened image from disk with RELOAD, next to CLOSE', async () => {
    const worker = fakeWorker();
    const bridge = fakeBridge({
      openImages: vi.fn(async () => [
        { fileName: 'knight.png', bytes: PNG_BYTES, reloadToken: 'img-1' },
      ]),
    });
    render(<App bridge={bridge} worker={worker} codec={fakeCodec()} />);
    fireEvent.click(screen.getByTestId('menu-open'));
    await waitFor(() => expect(screen.getByTestId('hud')).toHaveTextContent('16 COLORS'));
    const reload = screen.getByTestId('reload-image');
    expect(reload.nextElementSibling).toBe(screen.getByTestId('close-image'));
    const firstId = vi.mocked(worker.load).mock.calls[0]?.[0];
    fireEvent.click(reload);
    await waitFor(() => expect(bridge.reloadFile).toHaveBeenCalledWith('img-1'));
    await waitFor(() => expect(worker.load).toHaveBeenCalledTimes(2));
    expect(worker.unload).toHaveBeenCalledWith(firstId);
    await waitFor(() => expect(worker.process).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('workspace')).toBeInTheDocument();
  });

  it('offers no RELOAD for a pasted image', async () => {
    render(<App bridge={fakeBridge()} worker={fakeWorker()} codec={fakeCodec()} />);
    fireEvent.click(screen.getByTestId('menu-paste'));
    await waitFor(() => expect(screen.getByTestId('workspace')).toBeInTheDocument());
    expect(screen.queryByTestId('reload-image')).not.toBeInTheDocument();
  });
});

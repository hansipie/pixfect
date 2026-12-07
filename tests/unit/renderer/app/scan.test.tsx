import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../../../../src/renderer/app/App';
import type { WorkerClient } from '../../../../src/renderer/worker/client';
import type { ImageAudit } from '../../../../src/core/audit';
import type { PixfectBridge } from '../../../../src/shared/bridge';
import { PNG_BYTES, fakeBridge, fakeCodec, fakeResult } from '../fakes';

const REPAIR: ImageAudit = { status: 'repair', issues: ['mixed-cells', 'uneven-cells'] };
const OK: ImageAudit = { status: 'ok', issues: [] };
const UNCERTAIN: ImageAudit = { status: 'uncertain', issues: [] };

function setup(audits: Array<ImageAudit | Promise<ImageAudit>>, names: string[]) {
  const audit = vi.fn<() => Promise<ImageAudit>>();
  for (const a of audits) audit.mockImplementationOnce(async () => a);
  const worker = {
    load: vi.fn(),
    unload: vi.fn(),
    process: vi.fn(async () => fakeResult()),
    processSet: vi.fn(),
    audit,
  } as unknown as WorkerClient;
  const bridge: PixfectBridge = fakeBridge({
    scanFolder: vi.fn(async () => ({
      folderName: 'sprites',
      files: names.map((name) => ({ name, token: `t-${name}` })),
    })),
    reloadFile: vi.fn(async (token: string) => ({
      fileName: token.split('/').pop() ?? '',
      bytes: token.includes('broken') ? new Uint8Array([1]) : PNG_BYTES,
      reloadToken: token,
    })),
  });
  render(<App bridge={bridge} worker={worker} codec={fakeCodec()} />);
  fireEvent.click(screen.getByTestId('menu-scan'));
  return { bridge, audit };
}

const items = () => screen.queryAllByTestId('scan-item').map((el) => el.textContent);

describe('SCAN DIR', () => {
  it('lists only the images to repair, with the reason and the other counts', async () => {
    setup([OK, REPAIR, UNCERTAIN], ['clean.png', 'sub/bad.png', 'photo.png', 'broken.png']);
    await waitFor(() =>
      expect(screen.getByTestId('scan')).toHaveTextContent('1 TO REPAIR / 4 IMAGES'),
    );
    expect(items()).toEqual(['sub/bad.png◀']);
    expect(screen.getByTestId('scan')).toHaveTextContent('MIXED COLORS, UNEVEN PIXELS');
    expect(screen.getByTestId('scan')).toHaveTextContent('1 OK - 1 UNCERTAIN - 1 UNREADABLE');
  });

  it('opens the selected image, and CLOSE returns to the list on the same entry', async () => {
    const { bridge, audit } = setup([REPAIR, REPAIR], ['a.png', 'sub/b.png']);
    await waitFor(() => expect(screen.getAllByTestId('scan-item')[1]).toBeEnabled());
    fireEvent.click(screen.getByText('sub/b.png'));
    await waitFor(() => expect(screen.getByTestId('workspace')).toBeInTheDocument());
    expect(bridge.reloadFile).toHaveBeenLastCalledWith('t-sub/b.png');
    await waitFor(() => expect(screen.getByTestId('export-1x')).toBeEnabled());
    fireEvent.click(screen.getByTestId('export-1x'));
    await waitFor(() =>
      expect(bridge.saveFile).toHaveBeenCalledWith(
        expect.objectContaining({ nextTo: 't-sub/b.png' }),
      ),
    );
    fireEvent.click(await screen.findByTestId('dialog-choice-ok'));
    fireEvent.click(screen.getByTestId('close-image'));
    expect(screen.getAllByTestId('scan-item')[1]).toHaveFocus();
    expect(audit).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByTestId('scan-close'));
    expect(screen.getByTestId('title-screen')).toBeInTheDocument();
  });

  it('STOP ends the scan and makes the partial list usable', async () => {
    let finish: (a: ImageAudit) => void = () => undefined;
    const slow = new Promise<ImageAudit>((resolve) => (finish = resolve));
    const { audit } = setup([REPAIR, slow], ['a.png', 'b.png', 'c.png']);
    await waitFor(() => expect(audit).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('scan')).toHaveTextContent('SCANNING 1/3');
    expect(screen.getByTestId('scan-item')).toBeDisabled();
    fireEvent.click(screen.getByTestId('scan-stop'));
    await act(async () => finish(REPAIR));
    expect(audit).toHaveBeenCalledTimes(2);
    expect(items()).toEqual(['a.png◀']);
    expect(screen.getByTestId('scan')).toHaveTextContent('STOPPED AT 1/3');
    expect(screen.getByTestId('scan-item')).toBeEnabled();
  });

  it('says when there is nothing to repair or no image at all', async () => {
    setup([OK], ['a.png']);
    await waitFor(() => expect(screen.getByTestId('scan')).toHaveTextContent('NOTHING TO REPAIR'));
    fireEvent.keyDown(screen.getByTestId('scan'), { key: 'Escape' });
    expect(screen.getByTestId('title-screen')).toBeInTheDocument();
  });

  it('says when the folder has no image', async () => {
    setup([], []);
    await waitFor(() => expect(screen.getByTestId('scan')).toHaveTextContent('NO IMAGES FOUND'));
  });

  it('stays on the title screen when the folder choice is cancelled or fails', async () => {
    const bridge = fakeBridge();
    render(<App bridge={bridge} worker={{} as WorkerClient} codec={fakeCodec()} />);
    await act(async () => fireEvent.click(screen.getByTestId('menu-scan')));
    expect(screen.getByTestId('title-screen')).toBeInTheDocument();
    vi.mocked(bridge.scanFolder).mockRejectedValueOnce(new Error('COULD NOT READ FOLDER'));
    fireEvent.click(screen.getByTestId('menu-scan'));
    await waitFor(() =>
      expect(screen.getByTestId('dialog')).toHaveTextContent('COULD NOT READ FOLDER'),
    );
  });
});

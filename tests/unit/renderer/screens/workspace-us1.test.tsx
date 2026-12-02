import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Workspace, type WorkspaceProps } from '../../../../src/renderer/screens/Workspace';
import { createImage } from '../../../../src/core/image';
import { fakeResult } from '../fakes';

function props(overrides: Partial<WorkspaceProps> = {}): WorkspaceProps {
  return {
    source: {
      id: 's1',
      fileName: 'knight.png',
      format: 'png',
      byteSize: 100,
      pixels: createImage(538, 538),
    },
    result: fakeResult(),
    status: 'ready',
    exportScale: 8,
    onExportScale: vi.fn(),
    onExport: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
}

describe('Workspace header', () => {
  it('shows grid size, logical resolution, color count and hearts', () => {
    render(<Workspace {...props()} />);
    const hud = screen.getByTestId('hud');
    expect(hud).toHaveTextContent('GRID 8.4PX');
    expect(hud).toHaveTextContent('64×64');
    expect(hud).toHaveTextContent('16 COLORS');
    expect(screen.getByTestId('hearts').querySelectorAll('[data-filled="true"]').length).toBe(5);
    expect(screen.queryByText('LOW CONFIDENCE - ADJUST GRID')).toBeNull();
  });

  it('shows non-square cells as W×H', () => {
    const r = fakeResult();
    render(
      <Workspace
        {...props({ result: { ...r, grid: { ...r.grid, cellWidth: 8.4, cellHeight: 6 } } })}
      />,
    );
    expect(screen.getByTestId('hud')).toHaveTextContent('GRID 8.4×6.0PX');
  });

  it('warns when confidence is low (2 hearts or fewer)', () => {
    const r = fakeResult();
    render(<Workspace {...props({ result: { ...r, grid: { ...r.grid, confidence: 0.3 } } })} />);
    expect(screen.getByText('LOW CONFIDENCE - ADJUST GRID')).toBeInTheDocument();
  });

  it('offers a help button only when confidence is low, and explains the verdict', () => {
    const r = fakeResult();
    const { unmount } = render(<Workspace {...props()} />);
    expect(screen.queryByTestId('confidence-help')).toBeNull();
    unmount();
    const grid = {
      ...r.grid,
      confidence: 0.2,
      diagnostics: {
        reasons: ['no-grid-too-many-colors' as const],
        colorCount: 751,
        nativeFallback: true,
      },
    };
    render(<Workspace {...props({ result: { ...r, grid } })} />);
    const btn = screen.getByTestId('confidence-help');
    expect(btn).toHaveAttribute('aria-label');
    expect(screen.queryByTestId('dialog')).toBeNull();
    fireEvent.click(btn);
    expect(screen.getByTestId('dialog-details')).toHaveTextContent('751 COLORS');
    fireEvent.click(screen.getByTestId('dialog-choice-ok'));
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('shows a processing indicator while working', () => {
    render(<Workspace {...props({ status: 'processing', result: null })} />);
    expect(screen.getByText('PROCESSING...')).toBeInTheDocument();
  });
});

describe('Workspace panes and export', () => {
  it('shows ORIGINAL and RESULT side by side, and FLIP shows one at a time', () => {
    render(<Workspace {...props()} />);
    expect(screen.getByTestId('pane-original')).toBeInTheDocument();
    expect(screen.getByTestId('pane-result')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('compare-flip'));
    expect(screen.queryByTestId('pane-original')).toBeNull();
    fireEvent.click(screen.getByTestId('flip-toggle'));
    expect(screen.getByTestId('pane-original')).toBeInTheDocument();
    expect(screen.queryByTestId('pane-result')).toBeNull();
  });

  it('DIFF shows a single diff pane with the share of changed pixels', () => {
    // Source fully transparent, result opaque on its first cell (8×8 source pixels of 538×538).
    const r = fakeResult();
    const pixels = createImage(64, 64);
    pixels.data.set([255, 0, 0, 255], 0);
    render(<Workspace {...props({ result: { ...r, pixels } })} />);
    fireEvent.click(screen.getByTestId('compare-diff'));
    expect(screen.queryByTestId('pane-original')).toBeNull();
    expect(screen.queryByTestId('pane-result')).toBeNull();
    const pane = screen.getByTestId('pane-diff');
    expect(pane).toHaveTextContent('DIFF');
    // Grid of the fake result covers 17×17 source pixels; 8×8 of them changed.
    expect(screen.getByTestId('diff-stat')).toHaveTextContent('22.1% CHANGED');
    expect(screen.queryByTestId('flip-toggle')).toBeNull();
    fireEvent.click(screen.getByTestId('compare-side'));
    expect(screen.getByTestId('pane-original')).toBeInTheDocument();
  });

  it('DIFF waits for a result before comparing', () => {
    render(<Workspace {...props({ result: null, status: 'processing' })} />);
    fireEvent.click(screen.getByTestId('compare-diff'));
    expect(screen.getByTestId('pane-diff')).toHaveTextContent('NO IMAGE');
    expect(screen.queryByTestId('diff-stat')).toBeNull();
  });

  it('changes zoom with the stepper', () => {
    render(<Workspace {...props()} />);
    expect(screen.getByTestId('zoom')).toHaveTextContent('FIT');
    fireEvent.click(screen.getByTestId('zoom-inc'));
    expect(screen.getByTestId('zoom')).toHaveTextContent('1X');
    fireEvent.click(screen.getByTestId('zoom-inc'));
    expect(screen.getByTestId('zoom')).toHaveTextContent('2X');
  });

  it('exports at 1x and at the chosen scale', () => {
    const p = props();
    render(<Workspace {...p} />);
    fireEvent.click(screen.getByTestId('export-1x'));
    expect(p.onExport).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByTestId('export-scaled'));
    expect(p.onExport).toHaveBeenCalledWith(8);
    expect(screen.getByTestId('export-scaled')).toHaveTextContent('EXPORT X8');
    fireEvent.click(screen.getByTestId('export-scale-inc'));
    expect(p.onExportScale).toHaveBeenCalledWith(9);
  });

  it('disables export until a result exists, and closes the image', () => {
    const p = props({ result: null, status: 'processing' });
    render(<Workspace {...p} />);
    expect(screen.getByTestId('export-1x')).toBeDisabled();
    fireEvent.click(screen.getByTestId('close-image'));
    expect(p.onClose).toHaveBeenCalled();
  });

  it('renders the palette swatches', () => {
    render(<Workspace {...props()} />);
    expect(screen.getByTestId('swatches').querySelectorAll('[data-color]').length).toBe(1);
    expect(screen.getByTestId('swatches').querySelector('[data-color]')).toHaveAttribute(
      'data-color',
      'ff0000',
    );
  });
});

import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { TitleScreen } from '../../../../src/renderer/screens/TitleScreen';
import { PixelCanvas, fitScale } from '../../../../src/renderer/components/PixelCanvas';
import { createImage } from '../../../../src/core/image';
import pkg from '../../../../package.json';

describe('TitleScreen', () => {
  it('mirrors the arcade start screen', () => {
    render(
      <TitleScreen
        onOpen={vi.fn()}
        onPaste={vi.fn()}
        onOpenSet={vi.fn()}
        onScan={vi.fn()}
        busy={false}
      />,
    );
    expect(screen.getByRole('heading', { name: 'PIXFECT' })).toBeInTheDocument();
    expect(screen.getByText('DROP AN IMAGE TO START')).toBeInTheDocument();
    expect(screen.getByTestId('menu-open')).toHaveFocus();
    expect(screen.getByTestId('menu-open')).toHaveTextContent('OPEN◀');
    expect(screen.getByTestId('menu-paste')).toHaveTextContent('PASTE');
    expect(screen.getByTestId('menu-set')).toHaveTextContent('SET');
    expect(screen.getByTestId('hearts')).toBeInTheDocument();
  });

  it('calls the matching handlers', () => {
    const onOpen = vi.fn();
    const onPaste = vi.fn();
    const onOpenSet = vi.fn();
    const onScan = vi.fn();
    render(
      <TitleScreen
        onOpen={onOpen}
        onPaste={onPaste}
        onOpenSet={onOpenSet}
        onScan={onScan}
        busy={false}
      />,
    );
    fireEvent.click(screen.getByTestId('menu-open'));
    fireEvent.click(screen.getByTestId('menu-paste'));
    fireEvent.click(screen.getByTestId('menu-set'));
    fireEvent.click(screen.getByTestId('menu-scan'));
    expect(onOpen).toHaveBeenCalled();
    expect(onPaste).toHaveBeenCalled();
    expect(onOpenSet).toHaveBeenCalled();
    expect(onScan).toHaveBeenCalled();
  });

  it('shows a loading state', () => {
    render(
      <TitleScreen onOpen={vi.fn()} onPaste={vi.fn()} onOpenSet={vi.fn()} onScan={vi.fn()} busy />,
    );
    expect(screen.getByText('LOADING...')).toBeInTheDocument();
    expect(screen.getByTestId('menu-open')).toBeDisabled();
  });

  it('opens the ABOUT box with the package version and closes it with OK or Escape', () => {
    render(
      <TitleScreen
        onOpen={vi.fn()}
        onPaste={vi.fn()}
        onOpenSet={vi.fn()}
        onScan={vi.fn()}
        busy={false}
      />,
    );
    expect(screen.queryByTestId('about')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('menu-about'));
    expect(screen.getByTestId('about')).toHaveTextContent('PIXEL ART CLEANUP');
    expect(screen.getByTestId('about-version')).toHaveTextContent(`V${pkg.version}`);
    expect(screen.getByTestId('about')).toHaveTextContent('BY ANSICODE');
    expect(screen.getByTestId('about-ok')).toHaveFocus();
    fireEvent.click(screen.getByTestId('about-ok'));
    expect(screen.queryByTestId('about')).not.toBeInTheDocument();
    expect(screen.getByTestId('menu-about')).toHaveFocus();
    fireEvent.click(screen.getByTestId('menu-about'));
    fireEvent.keyDown(screen.getByTestId('about'), { key: 'Escape' });
    expect(screen.queryByTestId('about')).not.toBeInTheDocument();
  });
});

describe('PixelCanvas', () => {
  it('renders the image at an integer zoom with pixelated scaling', () => {
    render(<PixelCanvas image={createImage(10, 6)} zoom={4} label="RESULT" testId="result" />);
    const canvas = screen.getByTestId('result').querySelector('canvas')!;
    expect(canvas.width).toBe(10);
    expect(canvas.height).toBe(6);
    expect(canvas.style.width).toBe('40px');
    expect(canvas.style.height).toBe('24px');
    expect(screen.getByTestId('result')).toHaveAttribute('data-scale', '4');
  });

  it('FIT fills the pane with the exact ratio, not an integer rounded down', () => {
    // 136×24 in a 500×400 pane: 3.676×, where Math.floor would leave a quarter of the width empty.
    expect(fitScale(createImage(136, 24), { w: 500, h: 400 })).toBeCloseTo(500 / 136);
    expect(fitScale(createImage(100, 100), { w: 50, h: 80 })).toBe(0.5);
    expect(fitScale(createImage(10, 10), { w: 0, h: 80 })).toBe(1);
  });

  it('falls back to 1x when fitting into an unmeasured container', () => {
    render(<PixelCanvas image={createImage(10, 6)} zoom="fit" label="RESULT" testId="result" />);
    expect(screen.getByTestId('result')).toHaveAttribute('data-scale', '1');
  });

  it('pans by dragging', () => {
    render(<PixelCanvas image={createImage(10, 6)} zoom={2} label="RESULT" testId="result" />);
    const el = screen.getByTestId('result');
    fireEvent.pointerDown(el, { clientX: 10, clientY: 10, button: 0 });
    fireEvent.pointerMove(el, { clientX: 30, clientY: 25 });
    fireEvent.pointerUp(el);
    expect(el).toHaveAttribute('data-pan', '20,15');
  });

  it('reports picked source pixels in pick mode', () => {
    const onPick = vi.fn();
    render(
      <PixelCanvas
        image={createImage(10, 6)}
        zoom={2}
        label="ORIGINAL"
        testId="orig"
        onPick={onPick}
      />,
    );
    const layer = screen.getByTestId('orig-layer');
    layer.getBoundingClientRect = () => ({ left: 0, top: 0, width: 20, height: 12 }) as DOMRect;
    fireEvent.click(layer, { clientX: 7, clientY: 5 });
    expect(onPick).toHaveBeenCalledWith(3, 2);
  });

  it('renders an empty state without an image', () => {
    render(<PixelCanvas image={null} zoom={1} label="RESULT" testId="result" />);
    expect(screen.getByTestId('result')).toHaveTextContent('NO IMAGE');
  });
});

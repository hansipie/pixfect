import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import {
  SettingsPanel,
  type SettingsPanelProps,
} from '../../../../src/renderer/screens/SettingsPanel';
import {
  useDebounced,
  gridFrom,
  withCell,
  withOffset,
} from '../../../../src/renderer/app/settingsState';
import { GridOverlay } from '../../../../src/renderer/components/GridOverlay';
import { EditablePalette } from '../../../../src/renderer/components/PaletteSwatches';
import { DEFAULT_SETTINGS } from '../../../../src/core/settings';
import { fakeResult } from '../fakes';

const autoGrid = fakeResult().grid;

function props(overrides: Partial<SettingsPanelProps> = {}): SettingsPanelProps {
  return {
    settings: { ...DEFAULT_SETTINGS },
    autoGrid,
    customPaletteName: null,
    picking: false,
    onChange: vi.fn(),
    onReset: vi.fn(),
    onImportPalette: vi.fn(),
    onSavePalette: vi.fn(),
    onTogglePick: vi.fn(),
    ...overrides,
  };
}

describe('settingsState helpers', () => {
  it('turns the detected grid into a manual override', () => {
    expect(gridFrom(autoGrid)).toEqual({ cellWidth: 8.4, cellHeight: 8.4, offsetX: 0, offsetY: 0 });
  });

  it('changes the cell size (both axes) and keeps offsets inside the cell', () => {
    const g = { cellWidth: 8, cellHeight: 8, offsetX: 7.5, offsetY: 2 };
    expect(withCell(g, 4)).toEqual({ cellWidth: 4, cellHeight: 4, offsetX: 3.5, offsetY: 2 });
    expect(withOffset(g, 'x', 9)).toEqual({ ...g, offsetX: 7.9 });
    expect(withOffset(g, 'y', 3)).toEqual({ ...g, offsetY: 3 });
  });

  it('debounces values by 100 ms', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useDebounced(v, 100), {
      initialProps: { v: 1 },
    });
    rerender({ v: 2 });
    expect(result.current).toBe(1);
    act(() => vi.advanceTimersByTime(100));
    expect(result.current).toBe(2);
    vi.useRealTimers();
  });
});

describe('SettingsPanel', () => {
  it('switches to a manual grid when a grid stepper is used', () => {
    const p = props();
    render(<SettingsPanel {...p} />);
    expect(screen.getByTestId('grid-auto')).toHaveTextContent('AUTO◀');
    fireEvent.click(screen.getByTestId('cell-inc'));
    expect(p.onChange).toHaveBeenCalledWith({
      grid: { cellWidth: 8.5, cellHeight: 8.5, offsetX: 0, offsetY: 0 },
    });
    fireEvent.click(screen.getByTestId('offset-x-inc'));
    expect(p.onChange).toHaveBeenLastCalledWith({
      grid: { cellWidth: 8.4, cellHeight: 8.4, offsetX: 0.5, offsetY: 0 },
    });
  });

  it('returns to the automatic grid', () => {
    const p = props({
      settings: {
        ...DEFAULT_SETTINGS,
        grid: { cellWidth: 9, cellHeight: 9, offsetX: 0, offsetY: 0 },
      },
    });
    render(<SettingsPanel {...p} />);
    expect(screen.getByTestId('cell')).toHaveTextContent('9.0');
    fireEvent.click(screen.getByTestId('grid-auto'));
    expect(p.onChange).toHaveBeenCalledWith({ grid: null });
  });

  it('changes the color count within 2-256', () => {
    const p = props({ settings: { ...DEFAULT_SETTINGS, maxColors: 2 } });
    render(<SettingsPanel {...p} />);
    expect(screen.getByTestId('colors-dec')).toBeDisabled();
    fireEvent.click(screen.getByTestId('colors-inc'));
    expect(p.onChange).toHaveBeenCalledWith({ maxColors: 3 });
  });

  it('selects presets, auto palette and import', () => {
    const p = props();
    render(<SettingsPanel {...p} />);
    fireEvent.click(screen.getByTestId('palette-pico-8'));
    expect(p.onChange).toHaveBeenCalledWith({ paletteMode: 'preset', paletteRef: 'preset:pico-8' });
    fireEvent.click(screen.getByTestId('palette-auto'));
    expect(p.onChange).toHaveBeenCalledWith({ paletteMode: 'auto', paletteRef: 'auto' });
    fireEvent.click(screen.getByTestId('palette-import'));
    expect(p.onImportPalette).toHaveBeenCalled();
  });

  it('shows the imported palette name and disables COLORS for fixed palettes', () => {
    render(
      <SettingsPanel
        {...props({
          settings: { ...DEFAULT_SETTINGS, paletteMode: 'imported', paletteRef: 'imported:x.hex' },
          customPaletteName: 'SUNSET',
        })}
      />,
    );
    expect(screen.getByTestId('palette-imported')).toHaveTextContent('SUNSET◀');
    expect(screen.getByTestId('colors')).toHaveAttribute('aria-disabled', 'true');
  });

  it('sets background modes and toggles the eyedropper', () => {
    const p = props();
    render(<SettingsPanel {...p} />);
    fireEvent.click(screen.getByTestId('bg-auto'));
    expect(p.onChange).toHaveBeenCalledWith({ background: 'auto' });
    fireEvent.click(screen.getByTestId('bg-off'));
    expect(p.onChange).toHaveBeenCalledWith({ background: 'off' });
    fireEvent.click(screen.getByTestId('bg-pick'));
    expect(p.onTogglePick).toHaveBeenCalled();
  });

  it('shows the picked background color', () => {
    render(
      <SettingsPanel
        {...props({
          settings: { ...DEFAULT_SETTINGS, background: { pick: { r: 255, g: 0, b: 0 } } },
        })}
      />,
    );
    expect(screen.getByTestId('bg-pick')).toHaveTextContent('PICK #FF0000◀');
  });

  it('toggles stray cleanup, resets and saves the palette', () => {
    const p = props();
    render(<SettingsPanel {...p} />);
    fireEvent.click(screen.getByTestId('stray'));
    expect(p.onChange).toHaveBeenCalledWith({ removeStrayPixels: false });
    fireEvent.click(screen.getByTestId('reset'));
    expect(p.onReset).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('save-palette-gpl'));
    expect(p.onSavePalette).toHaveBeenCalledWith('gpl');
  });
});

describe('GridOverlay', () => {
  it('draws one line per cut at the current scale', () => {
    const { container } = render(
      <GridOverlay cutsX={[0, 8, 16]} cutsY={[0, 8]} width={16} height={8} scale={2} />,
    );
    const lines = container.querySelectorAll('line');
    expect(lines.length).toBe(5);
    expect(lines[1]).toHaveAttribute('x1', '16');
  });
});

describe('EditablePalette', () => {
  it('lets the user edit a swatch color', () => {
    const onEdit = vi.fn();
    render(<EditablePalette palette={fakeResult().palette} onEdit={onEdit} />);
    fireEvent.click(screen.getByTestId('swatch-0'));
    const input = screen.getByTestId('swatch-input');
    fireEvent.change(input, { target: { value: '#00ff00' } });
    expect(onEdit).toHaveBeenCalledWith(0, { r: 0, g: 255, b: 0 });
  });
});

/** Settings helpers for the UI: manual-grid editing rules and a 100 ms debounce (FR-016). */
import { useEffect, useState } from 'react';
import type { GridOverride } from '../../core/settings';
import type { PixelGrid } from '../../core/types';

export const SETTINGS_DEBOUNCE_MS = 100;

const round1 = (v: number) => Math.round(v * 10) / 10;

/** Starting point for manual tuning: the detected grid, rounded for the steppers. */
export function gridFrom(g: PixelGrid): GridOverride {
  const cellWidth = Math.min(64, Math.max(1, round1(g.cellWidth)));
  const cellHeight = Math.min(64, Math.max(1, round1(g.cellHeight)));
  return {
    cellWidth,
    cellHeight,
    offsetX: Math.min(round1(g.offsetX), round1(cellWidth - 0.1)),
    offsetY: Math.min(round1(g.offsetY), round1(cellHeight - 0.1)),
  };
}

/** Sets both cell dimensions; offsets wrap into the new cell. */
export function withCell(g: GridOverride, cell: number): GridOverride {
  return {
    cellWidth: cell,
    cellHeight: cell,
    offsetX: round1(g.offsetX % cell),
    offsetY: round1(g.offsetY % cell),
  };
}

/** Sets one offset, clamped to [0, cell − 0.1]. */
export function withOffset(g: GridOverride, axis: 'x' | 'y', value: number): GridOverride {
  const cell = axis === 'x' ? g.cellWidth : g.cellHeight;
  const v = round1(Math.min(Math.max(0, value), cell - 0.1));
  return axis === 'x' ? { ...g, offsetX: v } : { ...g, offsetY: v };
}

export function useDebounced<T>(value: T, ms = SETTINGS_DEBOUNCE_MS): T {
  const [current, setCurrent] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setCurrent(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return current;
}

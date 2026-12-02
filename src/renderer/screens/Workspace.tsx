/** Main screen once an image is loaded: HUD, ORIGINAL/RESULT panes, view controls, palette, export. */
import { useMemo, useState, type ReactNode } from 'react';
import { Hearts, filledHearts } from '../components/Hearts';
import { MenuItem } from '../components/MenuItem';
import { MenuRow } from '../components/MenuRow';
import { PaletteSwatches } from '../components/PaletteSwatches';
import { GridOverlay } from '../components/GridOverlay';
import { PixelCanvas, type Zoom } from '../components/PixelCanvas';
import { ValueStepper } from '../components/ValueStepper';
import { diffImage } from '../../core/compare/diff';
import { Dialog } from './Dialog';
import { confidenceHelp } from './confidenceHelp';
import type { ResultImage, SourceImage } from '../../core/types';
import type { Status } from '../app/state';

export interface WorkspaceProps {
  source: SourceImage;
  result: ResultImage | null;
  status: Status;
  exportScale: number;
  onExportScale: (n: number) => void;
  onExport: (scale: number) => void;
  onClose: () => void;
  /** Reads the image again from disk; absent when it has no file to reload (pasted, set...). */
  onReload?: (() => void) | undefined;
  /** Settings panel (User Story 2). */
  settingsPanel?: ReactNode;
  /** Set member strip (User Story 3). */
  setStrip?: ReactNode;
  /** Extra export actions (User Story 3). */
  extraExport?: ReactNode;
  /** Overlay drawn on the ORIGINAL pane (User Story 2 grid overlay). */
  originalOverlay?: (scale: number) => ReactNode;
  /** Pixel picking on the ORIGINAL pane (User Story 2 background eyedropper). */
  onPickOriginal?: (x: number, y: number) => void;
  /** Palette display override (User Story 2 editable swatches). */
  paletteView?: ReactNode;
}

/** One cut per logical pixel: the RESULT pane shows its own pixel grid. */
function cuts(n: number): number[] {
  return Array.from({ length: n + 1 }, (_, i) => i);
}

function cellLabel(w: number, h: number): string {
  return Math.abs(w - h) < 0.05 ? `${w.toFixed(1)}PX` : `${w.toFixed(1)}×${h.toFixed(1)}PX`;
}

export function Workspace(props: WorkspaceProps) {
  const { source, result, status, exportScale } = props;
  const [zoomStep, setZoomStep] = useState(0);
  const [compare, setCompare] = useState<'side' | 'flip' | 'diff'>('side');
  const [flipShowsOriginal, setFlipShowsOriginal] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const zoom: Zoom = zoomStep === 0 ? 'fit' : zoomStep;
  const grid = result?.grid;
  const lowConfidence = grid ? filledHearts(grid.confidence) <= 2 : false;
  const showOriginal = compare === 'side' || (compare === 'flip' && flipShowsOriginal);
  const showResult = compare === 'side' || (compare === 'flip' && !flipShowsOriginal);
  // Computed only while the DIFF view is open, and once per source/result pair.
  const diff = useMemo(
    () =>
      compare === 'diff' && result ? diffImage(source.pixels, result.pixels, result.grid) : null,
    [compare, source.pixels, result],
  );

  return (
    <div
      className="controls"
      data-testid="workspace"
      data-file={source.fileName}
      style={{ height: '100%' }}
    >
      <div className="hud" data-testid="hud">
        <div className="hud__stats">
          <span>
            GRID{' '}
            <span className="hud__value">
              {grid ? cellLabel(grid.cellWidth, grid.cellHeight) : '--'}
            </span>
            {'  '}
            <span className="hud__value">
              {grid ? `${grid.logicalWidth}×${grid.logicalHeight}` : '--'}
            </span>
            {'  '}
            <span className="hud__value">
              {result ? `${result.stats.colorCount} COLORS` : '--'}
            </span>
          </span>
          <span className="hud__file">
            <span className="hint">
              {source.fileName} {source.pixels.width}×{source.pixels.height}
              {status === 'processing' ? <span className="busy blink"> PROCESSING...</span> : null}
            </span>
            {props.onReload ? (
              <MenuItem
                label="RELOAD"
                onActivate={props.onReload}
                disabled={status === 'processing' || status === 'decoding'}
                testId="reload-image"
                title="READ THE IMAGE AGAIN FROM DISK"
              />
            ) : null}
            <MenuItem label="CLOSE" onActivate={props.onClose} testId="close-image" />
          </span>
          {lowConfidence ? (
            <span className="low-confidence">
              <span className="label-accent blink">LOW CONFIDENCE - ADJUST GRID</span>
              <button
                type="button"
                className="help-button"
                data-testid="confidence-help"
                aria-label="WHY IS THE CONFIDENCE LOW?"
                aria-haspopup="dialog"
                title="WHY IS THE CONFIDENCE LOW?"
                onClick={() => setHelpOpen(true)}
              >
                ?
              </button>
            </span>
          ) : null}
        </div>
        <Hearts confidence={grid?.confidence ?? 0} />
      </div>

      {helpOpen && grid && lowConfidence ? (
        <Dialog
          {...confidenceHelp(grid)}
          choices={[{ label: 'OK', onSelect: () => setHelpOpen(false) }]}
        />
      ) : null}

      {props.setStrip}

      <div className={`panes${compare === 'side' ? '' : ' panes--flip'}`}>
        {compare === 'diff' ? (
          <section className="pane" data-testid="pane-diff">
            <span className="pane__title">
              DIFF
              {diff ? (
                <span className="pane__stat" data-testid="diff-stat">
                  {' '}
                  {(diff.changedRatio * 100).toFixed(1)}% CHANGED
                </span>
              ) : null}
            </span>
            <PixelCanvas
              image={diff?.image ?? null}
              zoom={zoom}
              label="DIFF"
              testId="canvas-diff"
              {...(props.originalOverlay && showGrid ? { overlay: props.originalOverlay } : {})}
            />
          </section>
        ) : null}
        {showOriginal ? (
          <section className="pane" data-testid="pane-original">
            <span className="pane__title">ORIGINAL</span>
            <PixelCanvas
              image={source.pixels}
              zoom={zoom}
              label="ORIGINAL"
              testId="canvas-original"
              {...(props.originalOverlay && showGrid ? { overlay: props.originalOverlay } : {})}
              {...(props.onPickOriginal ? { onPick: props.onPickOriginal } : {})}
            />
          </section>
        ) : null}
        {showResult ? (
          <section className="pane" data-testid="pane-result">
            <span className="pane__title">RESULT</span>
            <PixelCanvas
              image={result?.pixels ?? null}
              zoom={zoom}
              label="RESULT"
              testId="canvas-result"
              {...(props.originalOverlay && showGrid && result
                ? {
                    overlay: (scale: number) => (
                      <GridOverlay
                        cutsX={cuts(result.pixels.width)}
                        cutsY={cuts(result.pixels.height)}
                        width={result.pixels.width}
                        height={result.pixels.height}
                        scale={scale}
                      />
                    ),
                  }
                : {})}
            />
          </section>
        ) : null}
      </div>

      <MenuRow label="view">
        <ValueStepper
          label="ZOOM"
          value={zoomStep}
          min={0}
          max={32}
          format={(v) => (v === 0 ? 'FIT' : `${v}X`)}
          onChange={setZoomStep}
          testId="zoom"
        />
        {props.originalOverlay ? (
          <MenuItem
            label={`GRID: ${showGrid ? 'ON' : 'OFF'}`}
            selected={showGrid}
            onActivate={() => setShowGrid((v) => !v)}
            testId="grid-toggle"
          />
        ) : null}
        <span className="menu-row__label">COMPARE:</span>
        <MenuItem
          label="SIDE"
          selected={compare === 'side'}
          onActivate={() => setCompare('side')}
          testId="compare-side"
        />
        <MenuItem
          label="FLIP"
          selected={compare === 'flip'}
          onActivate={() => setCompare('flip')}
          testId="compare-flip"
        />
        <MenuItem
          label="DIFF"
          selected={compare === 'diff'}
          onActivate={() => setCompare('diff')}
          testId="compare-diff"
        />
        {compare === 'flip' ? (
          <MenuItem
            label={flipShowsOriginal ? 'SHOWING ORIGINAL' : 'SHOWING RESULT'}
            onActivate={() => setFlipShowsOriginal((v) => !v)}
            testId="flip-toggle"
          />
        ) : null}
      </MenuRow>

      {props.settingsPanel}

      {props.paletteView ?? <PaletteSwatches palette={result?.palette ?? null} />}

      <MenuRow label="export">
        <MenuItem
          label="EXPORT 1X"
          onActivate={() => props.onExport(1)}
          disabled={!result}
          testId="export-1x"
        />
        <ValueStepper
          label="SCALE"
          value={exportScale}
          min={1}
          max={32}
          format={(v) => `${v}X`}
          onChange={props.onExportScale}
          testId="export-scale"
        />
        <MenuItem
          label={`EXPORT X${exportScale}`}
          onActivate={() => props.onExport(exportScale)}
          disabled={!result}
          testId="export-scaled"
        />
        {props.extraExport}
      </MenuRow>
    </div>
  );
}

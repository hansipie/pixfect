/** Manual tuning (User Story 2): grid, colors, palette, background, stray cleanup, reset, palette export. */
import { MenuItem } from '../components/MenuItem';
import { MenuRow } from '../components/MenuRow';
import { ValueStepper } from '../components/ValueStepper';
import { colorToHex } from '../../core/color/types';
import { PRESET_IDS, presetName } from '../../core/palette/presets';
import type { PaletteFormat } from '../../core/palette/io';
import type { ProcessingSettings } from '../../core/settings';
import type { PixelGrid } from '../../core/types';
import { gridFrom, withCell, withOffset } from '../app/settingsState';

export interface SettingsPanelProps {
  settings: ProcessingSettings;
  autoGrid: PixelGrid | null;
  customPaletteName: string | null;
  picking: boolean;
  onChange: (patch: Partial<ProcessingSettings>) => void;
  onReset: () => void;
  onImportPalette: () => void;
  onSavePalette: (format: PaletteFormat) => void;
  onTogglePick: () => void;
}

const fmt1 = (v: number) => v.toFixed(1);

export function SettingsPanel(p: SettingsPanelProps) {
  const { settings, autoGrid } = p;
  const base = settings.grid ?? (autoGrid ? gridFrom(autoGrid) : null);
  const bg = settings.background;
  const pickedHex = typeof bg === 'object' ? colorToHex(bg.pick).toUpperCase() : null;

  return (
    <section className="controls" aria-label="settings" data-testid="settings">
      <span className="section-title">SETTINGS</span>

      <MenuRow label="grid" title="GRID:">
        <MenuItem
          label="AUTO"
          selected={!settings.grid}
          onActivate={() => p.onChange({ grid: null })}
          testId="grid-auto"
        />
        <MenuItem
          label="MANUAL"
          selected={Boolean(settings.grid)}
          disabled={!base}
          onActivate={() => base && p.onChange({ grid: base })}
          testId="grid-manual"
        />
        {base ? (
          <>
            <ValueStepper
              label="CELL"
              value={base.cellWidth}
              min={1}
              max={64}
              step={0.1}
              format={fmt1}
              testId="cell"
              onChange={(v) => p.onChange({ grid: withCell(base, v) })}
            />
            <ValueStepper
              label="OFFSET X"
              value={base.offsetX}
              min={0}
              max={base.cellWidth - 0.1}
              step={0.5}
              format={fmt1}
              testId="offset-x"
              onChange={(v) => p.onChange({ grid: withOffset(base, 'x', v) })}
            />
            <ValueStepper
              label="Y"
              value={base.offsetY}
              min={0}
              max={base.cellHeight - 0.1}
              step={0.5}
              format={fmt1}
              testId="offset-y"
              onChange={(v) => p.onChange({ grid: withOffset(base, 'y', v) })}
            />
          </>
        ) : null}
      </MenuRow>

      <MenuRow label="palette" title="PALETTE:">
        <ValueStepper
          label="COLORS"
          value={settings.maxColors}
          min={2}
          max={256}
          testId="colors"
          disabled={settings.paletteMode !== 'auto'}
          onChange={(v) => p.onChange({ maxColors: v })}
        />
        <MenuItem
          label="AUTO"
          selected={settings.paletteMode === 'auto'}
          onActivate={() => p.onChange({ paletteMode: 'auto', paletteRef: 'auto' })}
          testId="palette-auto"
        />
        {PRESET_IDS.map((id) => (
          <MenuItem
            key={id}
            label={presetName(id)}
            selected={settings.paletteMode === 'preset' && settings.paletteRef === `preset:${id}`}
            onActivate={() => p.onChange({ paletteMode: 'preset', paletteRef: `preset:${id}` })}
            testId={`palette-${id}`}
          />
        ))}
        {p.customPaletteName ? (
          <MenuItem
            label={p.customPaletteName}
            selected={settings.paletteMode === 'imported'}
            onActivate={() => p.onChange({ paletteMode: 'imported' })}
            testId="palette-imported"
          />
        ) : null}
        <MenuItem label="IMPORT" onActivate={p.onImportPalette} testId="palette-import" />
      </MenuRow>

      <MenuRow label="background" title="BACKGROUND:">
        <MenuItem
          label="OFF"
          selected={bg === 'off'}
          onActivate={() => p.onChange({ background: 'off' })}
          testId="bg-off"
        />
        <MenuItem
          label="AUTO"
          selected={bg === 'auto'}
          onActivate={() => p.onChange({ background: 'auto' })}
          testId="bg-auto"
        />
        <MenuItem
          label={
            p.picking ? 'PICK... CLICK THE ORIGINAL' : pickedHex ? `PICK #${pickedHex}` : 'PICK'
          }
          selected={p.picking || pickedHex !== null}
          onActivate={p.onTogglePick}
          testId="bg-pick"
        />
        <MenuItem
          label={`STRAY CLEANUP: ${settings.removeStrayPixels ? 'ON' : 'OFF'}`}
          onActivate={() => p.onChange({ removeStrayPixels: !settings.removeStrayPixels })}
          testId="stray"
        />
      </MenuRow>

      <MenuRow label="settings actions">
        <MenuItem label="RESET" onActivate={p.onReset} testId="reset" />
        <span className="menu-row__label">SAVE PALETTE:</span>
        <MenuItem label="HEX" onActivate={() => p.onSavePalette('hex')} testId="save-palette-hex" />
        <MenuItem label="GPL" onActivate={() => p.onSavePalette('gpl')} testId="save-palette-gpl" />
        <MenuItem label="PNG" onActivate={() => p.onSavePalette('png')} testId="save-palette-png" />
      </MenuRow>
    </section>
  );
}

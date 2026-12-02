/** The active palette as pixel swatches (FR-010); EditablePalette lets the user change a color. */
import { useState } from 'react';
import { colorToHex, keyToColor, type Color } from '../../core/color/types';
import type { Palette } from '../../core/types';

interface Props {
  palette: Palette | null;
}

export function PaletteSwatches({ palette }: Props) {
  return (
    <div
      className="swatches"
      data-testid="swatches"
      aria-label={`PALETTE ${palette?.colors.length ?? 0} COLORS`}
    >
      {palette?.colors.map((c) => {
        const hex = colorToHex(c);
        return (
          <span
            key={hex}
            className="swatch"
            data-color={hex}
            title={`#${hex}`}
            style={{ background: `#${hex}` }}
          />
        );
      })}
    </div>
  );
}

interface EditableProps {
  palette: Palette | null;
  onEdit: (index: number, color: Color) => void;
}

export function EditablePalette({ palette, onEdit }: EditableProps) {
  const [editing, setEditing] = useState<number | null>(null);
  const current = editing !== null ? palette?.colors[editing] : undefined;
  return (
    <div className="menu-row" aria-label="palette">
      <div className="swatches" data-testid="swatches">
        {palette?.colors.map((c, i) => {
          const hex = colorToHex(c);
          return (
            <button
              type="button"
              key={`${i}-${hex}`}
              className={`swatch swatch--editable${editing === i ? ' swatch--editing' : ''}`}
              data-color={hex}
              data-testid={`swatch-${i}`}
              title={`EDIT #${hex.toUpperCase()}`}
              aria-label={`EDIT COLOR ${i + 1} #${hex.toUpperCase()}`}
              style={{ background: `#${hex}` }}
              onClick={() => setEditing(editing === i ? null : i)}
            />
          );
        })}
      </div>
      {editing !== null && current ? (
        <label className="swatch-editor">
          <span className="hint">COLOR {editing + 1}</span>
          <input
            type="color"
            data-testid="swatch-input"
            value={`#${colorToHex(current)}`}
            onChange={(e) => onEdit(editing, keyToColor(parseInt(e.target.value.slice(1), 16)))}
          />
        </label>
      ) : null}
    </div>
  );
}

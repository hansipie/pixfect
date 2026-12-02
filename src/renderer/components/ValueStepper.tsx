/** "LABEL ◀ value ▶" control: Left/Right (or the arrow buttons) change the value within [min, max]. */
import type { KeyboardEvent } from 'react';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
  onChange: (v: number) => void;
  testId: string;
  disabled?: boolean;
}

function roundTo(v: number, step: number): number {
  const decimals = Math.max(0, -Math.floor(Math.log10(step)));
  return Number(v.toFixed(decimals));
}

export function ValueStepper({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
  testId,
  disabled = false,
}: Props) {
  function change(direction: 1 | -1) {
    const next = roundTo(Math.min(max, Math.max(min, value + direction * step)), step);
    if (next !== value) onChange(next);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      change(e.key === 'ArrowRight' ? 1 : -1);
    }
  }

  const text = format ? format(value) : String(value);
  return (
    <div
      className="stepper"
      data-testid={testId}
      data-menu-item=""
      tabIndex={disabled ? -1 : 0}
      role="spinbutton"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={text}
      aria-disabled={disabled}
      onKeyDown={onKeyDown}
    >
      <span className="stepper__label">{label}</span>
      <button
        type="button"
        className="stepper__btn"
        tabIndex={-1}
        data-testid={`${testId}-dec`}
        aria-label={`DECREASE ${label}`}
        disabled={disabled || value <= min}
        onClick={() => change(-1)}
      >
        ◀
      </button>
      <span className="stepper__value">{text}</span>
      <button
        type="button"
        className="stepper__btn"
        tabIndex={-1}
        data-testid={`${testId}-inc`}
        aria-label={`INCREASE ${label}`}
        disabled={disabled || value >= max}
        onClick={() => change(1)}
      >
        ▶
      </button>
    </div>
  );
}

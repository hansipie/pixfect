/** A text menu entry; the ◀ arrow marks focus or selection, like the "YES◀ NO" reference prompt. */
import { useState, type KeyboardEvent } from 'react';

interface Props {
  label: string;
  onActivate: () => void;
  selected?: boolean;
  disabled?: boolean;
  large?: boolean;
  testId?: string;
  title?: string;
}

export function MenuItem({
  label,
  onActivate,
  selected = false,
  disabled = false,
  large = false,
  testId,
  title,
}: Props) {
  const [focused, setFocused] = useState(false);
  const showArrow = (focused || selected) && !disabled;

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'Enter' && !disabled) {
      e.preventDefault();
      onActivate();
    }
  }

  return (
    <button
      type="button"
      className={`menu-item${showArrow ? ' menu-item--active' : ''}${large ? ' menu-item--large' : ''}`}
      data-testid={testId}
      data-menu-item=""
      aria-pressed={selected}
      disabled={disabled}
      title={title}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onClick={() => {
        if (!disabled) onActivate();
      }}
      onKeyDown={onKeyDown}
    >
      {label}
      {showArrow ? (
        <span className="arrow" aria-hidden="true">
          ◀
        </span>
      ) : null}
    </button>
  );
}

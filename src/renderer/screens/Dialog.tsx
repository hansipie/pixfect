/** Arcade prompt: orange title, message, and a "YES◀ NO" style menu (contracts/ui-design.md › Dialogs). */
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { MenuItem } from '../components/MenuItem';
import { MenuRow } from '../components/MenuRow';

export interface DialogChoice {
  label: string;
  onSelect: () => void;
}

interface Props {
  title: string;
  message: string;
  /** Optional bullet lines shown under the message. */
  details?: string[];
  choices: DialogChoice[];
}

export function Dialog({ title, message, details, choices }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-menu-item]')?.focus();
  }, []);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      choices[choices.length - 1]?.onSelect();
    }
  }

  return (
    <div className="dialog-backdrop">
      <div
        ref={ref}
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby="dialog-message"
        data-testid="dialog"
        onKeyDown={onKeyDown}
      >
        <h2 id="dialog-title" className="title dialog__title">
          {title}
        </h2>
        <p id="dialog-message" className="subtitle">
          {message}
        </p>
        {details && details.length > 0 ? (
          <ul className="dialog__details" data-testid="dialog-details">
            {details.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        ) : null}
        <MenuRow label="choices" center>
          {choices.map((c) => (
            <MenuItem
              key={c.label}
              label={c.label}
              large
              onActivate={c.onSelect}
              testId={`dialog-choice-${c.label.toLowerCase().replace(/\s+/g, '-')}`}
            />
          ))}
        </MenuRow>
      </div>
    </div>
  );
}

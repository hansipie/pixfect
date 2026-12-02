/** Horizontal group of menu items with Left/Right focus movement (wraps around). */
import { useRef, type KeyboardEvent, type ReactNode } from 'react';

interface Props {
  label: string;
  title?: string;
  center?: boolean;
  children: ReactNode;
  testId?: string;
}

export function MenuRow({ label, title, center = false, children, testId }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.defaultPrevented || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    const items = Array.from(
      ref.current?.querySelectorAll<HTMLElement>('[data-menu-item]:not(:disabled)') ?? [],
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (index < 0 || items.length === 0) return;
    e.preventDefault();
    const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  }

  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      className={`menu-row${center ? ' menu-row--center' : ''}`}
      onKeyDown={onKeyDown}
      data-testid={testId}
    >
      {title ? <span className="menu-row__label">{title}</span> : null}
      {children}
    </div>
  );
}

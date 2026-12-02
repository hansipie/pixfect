/** ABOUT box: icon, name, tagline, version (from package.json at build time) and author. */
import { useEffect, useRef, type KeyboardEvent } from 'react';
import iconUrl from '../assets/icon.png';
import { MenuItem } from '../components/MenuItem';
import { MenuRow } from '../components/MenuRow';

export function About({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-menu-item]')?.focus();
  }, []);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        ref={ref}
        className="dialog about"
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        data-testid="about"
        onKeyDown={onKeyDown}
        onClick={(e) => e.stopPropagation()}
      >
        <img className="about__icon" src={iconUrl} alt="" />
        <h2 id="about-title" className="title dialog__title">
          PIXFECT
        </h2>
        <p className="subtitle">PIXEL ART CLEANUP</p>
        <p className="about__version" data-testid="about-version">
          V{__APP_VERSION__}
        </p>
        <p className="about__by">BY ANSICODE</p>
        <MenuRow label="about" center>
          <MenuItem label="OK" large onActivate={onClose} testId="about-ok" />
        </MenuRow>
      </div>
    </div>
  );
}

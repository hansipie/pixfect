/** Empty state mirroring the reference arcade screen: big title, prompt, and OPEN◀ PASTE SET. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Hearts } from '../components/Hearts';
import { MenuItem } from '../components/MenuItem';
import { MenuRow } from '../components/MenuRow';
import { About } from './About';

interface Props {
  onOpen: () => void;
  onPaste: () => void;
  onOpenSet: () => void;
  busy: boolean;
}

export function TitleScreen({ onOpen, onPaste, onOpenSet, busy }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const closeAbout = useCallback(() => {
    setAboutOpen(false);
    ref.current?.querySelector<HTMLElement>('[data-testid="menu-about"]')?.focus();
  }, []);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-menu-item]:not(:disabled)')?.focus();
  }, [busy]);

  return (
    <div className="title-screen" data-testid="title-screen" ref={ref}>
      <div className="hud" style={{ position: 'absolute', top: 32, left: 40, right: 40 }}>
        <div className="hud__stats">
          <span>PIXFECT V1</span>
          <span className="hud__value">NO IMAGE</span>
        </div>
        <Hearts confidence={0} />
      </div>
      <h1 className="title">PIXFECT</h1>
      <p className="subtitle">
        {busy ? <span className="blink">LOADING...</span> : 'DROP AN IMAGE TO START'}
      </p>
      <MenuRow label="start menu" center>
        <MenuItem label="OPEN" large onActivate={onOpen} disabled={busy} testId="menu-open" />
        <MenuItem label="PASTE" large onActivate={onPaste} disabled={busy} testId="menu-paste" />
        <MenuItem label="SET" large onActivate={onOpenSet} disabled={busy} testId="menu-set" />
      </MenuRow>
      <div className="title-screen__corner">
        <MenuItem label="ABOUT" onActivate={() => setAboutOpen(true)} testId="menu-about" />
      </div>
      {aboutOpen ? <About onClose={closeAbout} /> : null}
    </div>
  );
}

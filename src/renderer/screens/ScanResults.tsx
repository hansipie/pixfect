/** SCAN DIR window: progress, then the list of images to repair; selecting one opens it. */
import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { AuditIssue } from '../../core/audit';
import type { FolderScan, RepairItem } from '../app/useFolderScan';
import { MenuItem } from '../components/MenuItem';
import { MenuRow } from '../components/MenuRow';

interface Props {
  scan: FolderScan;
  /** Entry opened last, focused when coming back to the list. */
  lastOpened: string | null;
  busy: boolean;
  onSelect: (item: RepairItem) => void;
  onStop: () => void;
  onClose: () => void;
}

const ISSUE_LABELS: Record<AuditIssue, string> = {
  'mixed-cells': 'MIXED COLORS',
  'uneven-cells': 'UNEVEN PIXELS',
  'semi-transparent': 'SEMI-TRANSPARENT',
};

function summary({ total, running, repairs, counts }: FolderScan): string {
  const done = counts.ok + counts.repair + counts.uncertain + counts.unreadable;
  if (running) return `SCANNING ${done}/${total}`;
  if (total === 0) return 'NO IMAGES FOUND';
  if (done < total) return `STOPPED AT ${done}/${total} - ${repairs.length} TO REPAIR`;
  if (repairs.length === 0) return `NOTHING TO REPAIR / ${total} IMAGES`;
  return `${repairs.length} TO REPAIR / ${total} IMAGES`;
}

export function ScanResults({ scan, lastOpened, busy, onSelect, onStop, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const { running, repairs, counts } = scan;
  const locked = running || busy;

  useEffect(() => {
    const items = Array.from(
      ref.current?.querySelectorAll<HTMLElement>('[data-menu-item]:not(:disabled)') ?? [],
    );
    const last = items.find((el) => el.closest('li')?.dataset['token'] === lastOpened);
    (last ?? items[0])?.focus();
  }, [locked, lastOpened]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  }

  return (
    <div className="dialog-backdrop scan-backdrop">
      <div
        ref={ref}
        className="dialog scan"
        role="dialog"
        aria-modal="true"
        aria-labelledby="scan-title"
        data-testid="scan"
        onKeyDown={onKeyDown}
      >
        <h2 id="scan-title" className="title dialog__title">
          SCAN DIR
        </h2>
        <p className="scan__folder">{scan.folderName}</p>
        <p className="subtitle">{summary(scan)}</p>
        {repairs.length > 0 ? (
          <ul className="scan__list">
            {repairs.map((item) => (
              <li key={item.token} data-token={item.token}>
                <MenuRow label={item.name}>
                  <MenuItem
                    label={item.name}
                    onActivate={() => onSelect(item)}
                    disabled={locked}
                    testId="scan-item"
                  />
                </MenuRow>
                <span className="hint">
                  {item.issues.map((issue) => ISSUE_LABELS[issue]).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="hint scan__counts">
          {`${counts.ok} OK - ${counts.uncertain} UNCERTAIN - ${counts.unreadable} UNREADABLE`}
        </p>
        <MenuRow label="scan actions" center>
          {running ? <MenuItem label="STOP" large onActivate={onStop} testId="scan-stop" /> : null}
          <MenuItem label="CLOSE" large onActivate={onClose} testId="scan-close" />
        </MenuRow>
      </div>
    </div>
  );
}

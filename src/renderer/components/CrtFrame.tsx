/**
 * Outer CRT bezel + rounded screen with grid lines, and a curvature overlay that makes the tube
 * look bulged (vignette + soft center glow) without distorting the pixels underneath.
 */
import type { ReactNode } from 'react';

export function CrtFrame({ children }: { children: ReactNode }) {
  return (
    <div className="crt" data-testid="crt-frame">
      <div className="crt__screen" data-testid="crt-screen">
        <div className="crt__content">{children}</div>
        <div className="crt__curve" data-testid="crt-curve" aria-hidden="true" />
      </div>
    </div>
  );
}

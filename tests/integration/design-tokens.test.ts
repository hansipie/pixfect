/** Accessibility rules from contracts/ui-design.md, checked against the real stylesheets. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const STYLES = join(__dirname, '..', '..', 'src', 'renderer', 'styles');
const tokens = readFileSync(join(STYLES, 'tokens.css'), 'utf8');
const global = readFileSync(join(STYLES, 'global.css'), 'utf8');

function token(name: string): string {
  const m = new RegExp(`--${name}:\\s*#([0-9a-fA-F]{6})`).exec(tokens);
  if (!m?.[1]) throw new Error(`token --${name} not found`);
  return m[1];
}

function luminance(hex: string): number {
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

describe('design tokens', () => {
  it('main text on the screen has at least 7:1 contrast', () => {
    expect(contrast(token('text'), token('screen'))).toBeGreaterThanOrEqual(7);
    expect(contrast(token('text'), token('screen-deep'))).toBeGreaterThanOrEqual(7);
  });

  it('dim text and the accent stay readable (≥ 4.5:1)', () => {
    for (const fg of ['text-dim', 'accent', 'danger'])
      expect(contrast(token(fg), token('screen'))).toBeGreaterThanOrEqual(4.5);
  });

  it('disables blinking for users who prefer reduced motion', () => {
    expect(global).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\.arrow[^}]*animation: none/s,
    );
  });

  it('renders canvases with crisp pixels', () => {
    expect(global).toMatch(/canvas\s*\{[^}]*image-rendering: pixelated/s);
  });

  it('bundles the pixel font locally (offline)', () => {
    expect(tokens).toMatch(/url\('\.\.\/assets\/fonts\/PressStart2P\.woff2'\)/);
    expect(tokens).not.toMatch(/https?:\/\//);
  });
});

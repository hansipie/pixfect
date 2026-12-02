import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Hearts } from '../../../../src/renderer/components/Hearts';
import { CrtFrame } from '../../../../src/renderer/components/CrtFrame';

describe('Hearts', () => {
  it.each([
    [0, 0],
    [0.09, 0],
    [0.5, 3],
    [0.62, 3],
    [0.85, 4],
    [1, 5],
  ])('confidence %s shows %s filled hearts', (confidence, filled) => {
    render(<Hearts confidence={confidence} />);
    const hearts = screen.getByTestId('hearts');
    expect(hearts.querySelectorAll('[data-filled="true"]').length).toBe(filled);
    expect(hearts.querySelectorAll('[data-filled]').length).toBe(5);
    expect(hearts).toHaveAccessibleName(`GRID CONFIDENCE ${filled} OF 5`);
  });

  it('clamps out-of-range confidence', () => {
    render(<Hearts confidence={3} />);
    expect(screen.getByTestId('hearts').querySelectorAll('[data-filled="true"]').length).toBe(5);
  });
});

describe('CrtFrame', () => {
  it('renders bezel, screen and curvature layers, without a glass reflection', () => {
    render(
      <CrtFrame>
        <p>HELLO</p>
      </CrtFrame>,
    );
    expect(screen.getByTestId('crt-frame')).toBeInTheDocument();
    expect(screen.getByTestId('crt-screen')).toHaveTextContent('HELLO');
    // The bulge overlay is decorative: hidden from assistive tech and empty.
    const curve = screen.getByTestId('crt-curve');
    expect(curve).toHaveAttribute('aria-hidden', 'true');
    expect(curve).toBeEmptyDOMElement();
    expect(screen.queryByTestId('crt-glass')).not.toBeInTheDocument();
  });
});

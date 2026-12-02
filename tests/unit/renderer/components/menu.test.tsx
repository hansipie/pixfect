import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MenuItem } from '../../../../src/renderer/components/MenuItem';
import { MenuRow } from '../../../../src/renderer/components/MenuRow';
import { ValueStepper } from '../../../../src/renderer/components/ValueStepper';

describe('MenuItem', () => {
  it('shows the selection arrow only when focused', () => {
    render(<MenuItem label="YES" onActivate={() => undefined} testId="yes" />);
    const item = screen.getByTestId('yes');
    expect(item).toHaveTextContent(/^YES$/);
    fireEvent.focus(item);
    expect(item).toHaveTextContent('YES◀');
    fireEvent.blur(item);
    expect(item).toHaveTextContent(/^YES$/);
  });

  it('shows the arrow when marked selected', () => {
    render(<MenuItem label="AUTO" selected onActivate={() => undefined} testId="auto" />);
    expect(screen.getByTestId('auto')).toHaveTextContent('AUTO◀');
    expect(screen.getByTestId('auto')).toHaveAttribute('aria-pressed', 'true');
  });

  it('activates on click and Enter', () => {
    const onActivate = vi.fn();
    render(<MenuItem label="GO" onActivate={onActivate} testId="go" />);
    fireEvent.click(screen.getByTestId('go'));
    fireEvent.keyDown(screen.getByTestId('go'), { key: 'Enter' });
    expect(onActivate).toHaveBeenCalledTimes(2);
  });

  it('does not activate when disabled', () => {
    const onActivate = vi.fn();
    render(<MenuItem label="GO" disabled onActivate={onActivate} testId="go" />);
    fireEvent.click(screen.getByTestId('go'));
    expect(onActivate).not.toHaveBeenCalled();
  });
});

describe('MenuRow', () => {
  it('moves focus between items with Left/Right arrows', () => {
    render(
      <MenuRow label="choices">
        <MenuItem label="A" onActivate={() => undefined} testId="a" />
        <MenuItem label="B" onActivate={() => undefined} testId="b" />
        <MenuItem label="C" onActivate={() => undefined} testId="c" />
      </MenuRow>,
    );
    screen.getByTestId('a').focus();
    fireEvent.keyDown(screen.getByTestId('a'), { key: 'ArrowRight' });
    expect(screen.getByTestId('b')).toHaveFocus();
    fireEvent.keyDown(screen.getByTestId('b'), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByTestId('c'), { key: 'ArrowRight' });
    expect(screen.getByTestId('a')).toHaveFocus();
    fireEvent.keyDown(screen.getByTestId('a'), { key: 'ArrowLeft' });
    expect(screen.getByTestId('c')).toHaveFocus();
  });
});

describe('ValueStepper', () => {
  it('renders label and value with arrows', () => {
    render(
      <ValueStepper
        label="COLORS"
        value={16}
        min={2}
        max={256}
        onChange={() => undefined}
        testId="colors"
      />,
    );
    expect(screen.getByTestId('colors')).toHaveTextContent('COLORS◀16▶');
  });

  it('changes value with Left/Right and clamps to range', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <ValueStepper label="ZOOM" value={2} min={1} max={3} onChange={onChange} testId="zoom" />,
    );
    const el = screen.getByTestId('zoom');
    fireEvent.keyDown(el, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith(3);
    fireEvent.keyDown(el, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith(1);
    rerender(
      <ValueStepper label="ZOOM" value={3} min={1} max={3} onChange={onChange} testId="zoom" />,
    );
    onChange.mockClear();
    fireEvent.keyDown(el, { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('supports fractional steps and custom formatting', () => {
    const onChange = vi.fn();
    render(
      <ValueStepper
        label="CELL"
        value={8.4}
        min={1}
        max={64}
        step={0.1}
        format={(v) => v.toFixed(1)}
        onChange={onChange}
        testId="cell"
      />,
    );
    fireEvent.click(screen.getByTestId('cell-inc'));
    expect(onChange).toHaveBeenLastCalledWith(8.5);
    fireEvent.click(screen.getByTestId('cell-dec'));
    expect(onChange).toHaveBeenLastCalledWith(8.3);
  });
});

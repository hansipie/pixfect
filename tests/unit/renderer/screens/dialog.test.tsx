import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Dialog } from '../../../../src/renderer/screens/Dialog';

describe('Dialog', () => {
  it('renders title, message and menu choices, focusing the first', () => {
    const onYes = vi.fn();
    const onNo = vi.fn();
    render(
      <Dialog
        title="ANIMATED FILE"
        message="LOAD FRAMES AS A SET?"
        choices={[
          { label: 'YES', onSelect: onYes },
          { label: 'NO', onSelect: onNo },
        ]}
      />,
    );
    expect(screen.getByTestId('dialog')).toHaveTextContent('ANIMATED FILE');
    expect(screen.getByTestId('dialog')).toHaveTextContent('LOAD FRAMES AS A SET?');
    expect(screen.getByTestId('dialog-choice-yes')).toHaveFocus();
    fireEvent.click(screen.getByTestId('dialog-choice-no'));
    expect(onNo).toHaveBeenCalled();
  });

  it('closes with Escape using the last choice', () => {
    const onOk = vi.fn();
    render(<Dialog title="ERROR" message="BAD" choices={[{ label: 'OK', onSelect: onOk }]} />);
    fireEvent.keyDown(screen.getByTestId('dialog'), { key: 'Escape' });
    expect(onOk).toHaveBeenCalled();
  });
});

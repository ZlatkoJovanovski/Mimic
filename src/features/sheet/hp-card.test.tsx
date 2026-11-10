import '@/i18n';

import { fireEvent, screen } from '@testing-library/react-native';

import type { HpState } from '@/rules/death-saves';
import { renderWithTheme } from '@/test/render';

import { HpCard } from './components/HpCard';

const state = (over: Partial<HpState> = {}): HpState => ({
  current: 10,
  temp: 0,
  max: 12,
  deathSuccess: 0,
  deathFail: 0,
  ...over,
});

describe('HpCard', () => {
  it('shows current and maximum HP, plus temporary HP', async () => {
    await renderWithTheme(<HpCard state={state({ temp: 3 })} onChange={() => {}} />);
    expect(screen.getByLabelText('Hit points 10 of 12')).toBeTruthy();
    expect(screen.getByText('+3 temp')).toBeTruthy();
  });

  it('damage is applied to temporary HP first', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<HpCard state={state({ temp: 5 })} onChange={onChange} />);
    await fireEvent.changeText(screen.getByLabelText('Amount'), '7');
    await fireEvent.press(screen.getByLabelText('Damage'));
    expect(onChange).toHaveBeenCalledWith(state({ temp: 0, current: 8 }));
  });

  it('healing stops at the maximum', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<HpCard state={state()} onChange={onChange} />);
    await fireEvent.changeText(screen.getByLabelText('Amount'), '50');
    await fireEvent.press(screen.getByLabelText('Heal'));
    expect(onChange).toHaveBeenCalledWith(state({ current: 12 }));
  });

  it('sets temporary HP without stacking', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<HpCard state={state({ temp: 6 })} onChange={onChange} />);
    await fireEvent.changeText(screen.getByLabelText('Amount'), '4');
    await fireEvent.press(screen.getByLabelText('Set temporary HP'));
    expect(onChange).toHaveBeenCalledWith(state({ temp: 6 }));
  });

  it('only accepts digits and disables the buttons for an amount of zero', async () => {
    await renderWithTheme(<HpCard state={state()} onChange={() => {}} />);
    await fireEvent.changeText(screen.getByLabelText('Amount'), 'ab1x2');
    expect(screen.getByLabelText('Amount').props.value).toBe('12');
    await fireEvent.changeText(screen.getByLabelText('Amount'), '');
    expect(screen.getByLabelText('Damage').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText('Heal').props.accessibilityState.disabled).toBe(true);
  });

  it('at 0 HP it shows the dying status and death saves that can be adjusted', async () => {
    const onChange = jest.fn();
    await renderWithTheme(
      <HpCard state={state({ current: 0, deathSuccess: 1 })} onChange={onChange} />,
    );
    expect(screen.getByText('Dying')).toBeTruthy();
    expect(screen.getByText('Death saving throws')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Increase Failures'));
    expect(onChange).toHaveBeenCalledWith(state({ current: 0, deathSuccess: 1, deathFail: 1 }));
  });

  it('shows stable and dead states, and no death saves while healthy', async () => {
    const { rerender } = await renderWithTheme(<HpCard state={state()} onChange={() => {}} />);
    expect(screen.queryByText('Death saving throws')).toBeNull();
    await rerender(<HpCard state={state({ current: 0, deathSuccess: 3 })} onChange={() => {}} />);
    expect(screen.getByText('Stable')).toBeTruthy();
    await rerender(<HpCard state={state({ current: 0, deathFail: 3 })} onChange={() => {}} />);
    expect(screen.getByText('Dead')).toBeTruthy();
  });
});

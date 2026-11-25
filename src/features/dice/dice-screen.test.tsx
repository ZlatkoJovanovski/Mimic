import '@/i18n';

import { act, fireEvent, screen } from '@testing-library/react-native';

import DiceScreen from '@/app/(tabs)/dice';
import { seededRng } from '@/rules/dice/rng';
import { rollDice } from '@/rules/dice/roll';
import { ParseError } from '@/rules/dice/types';
import { useDiceTray } from '@/stores/dice-tray';
import { settingsDefaults, useSettings } from '@/stores/settings';
import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

const mockMutate = jest.fn();
let mockHistory: unknown[] = [];

let mockShakeListener: ((s: { x: number; y: number; z: number }) => void) | null = null;
const mockRemove = jest.fn();
jest.mock('expo-sensors', () => ({
  Accelerometer: {
    setUpdateInterval: jest.fn(),
    addListener: (fn: (s: { x: number; y: number; z: number }) => void) => {
      mockShakeListener = fn;
      return { remove: mockRemove };
    },
  },
}));

jest.mock('expo-router', () => ({ useIsFocused: () => true }));

jest.mock('expo-sqlite/kv-store', () => {
  const mem = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItemSync: (k: string) => mem.get(k) ?? null,
      setItemSync: (k: string, v: string) => void mem.set(k, v),
      removeItemSync: (k: string) => mem.delete(k),
    },
  };
});

jest.mock('./hooks/use-roll', () => ({
  useRoll: () => ({ mutate: mockMutate }),
  useRollHistory: () => ({ data: mockHistory }),
  useClearRolls: () => ({ mutate: jest.fn() }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockHistory = [];
  useDiceTray.setState({ mode: 'normal', expression: '', last: null });
});

describe('Dice screen: shake to roll', () => {
  const shake = async () => {
    jest.useFakeTimers();
    for (let i = 0; i < 4; i++) {
      await act(async () => {
        mockShakeListener?.({ x: 2.5, y: 0.5, z: 1.5 });
        jest.advanceTimersByTime(150);
      });
    }
    jest.useRealTimers();
  };

  beforeEach(() => {
    mockShakeListener = null;
    useSettings.setState({ ...settingsDefaults });
  });

  it('rolls the typed expression when the phone is shaken', async () => {
    useDiceTray.setState({ expression: '2d6+3' });
    await renderWithTheme(<DiceScreen />);
    await shake();
    expect(mockMutate).toHaveBeenCalledWith(
      { expression: '2d6+3', mode: 'normal' },
      expect.anything(),
    );
  });

  it('rolls a d20 when nothing is typed', async () => {
    await renderWithTheme(<DiceScreen />);
    await shake();
    expect(mockMutate).toHaveBeenCalledWith(
      { expression: '1d20', mode: 'normal' },
      expect.anything(),
    );
  });

  it('does not listen when shake to roll is off, and says nothing about it', async () => {
    useSettings.getState().setShakeToRoll(false);
    await renderWithTheme(<DiceScreen />);
    expect(mockShakeListener).toBeNull();
    expect(screen.queryByText(/Shake your phone/)).toBeNull();
  });

  it('stops listening when the screen goes away', async () => {
    await renderWithTheme(<DiceScreen />);
    await act(async () => screen.unmount());
    expect(mockRemove).toHaveBeenCalled();
  });
});

describe('Dice screen', () => {
  it('rolls a quick die, applying advantage only to the d20', async () => {
    await renderWithTheme(<DiceScreen />);
    await fireEvent.press(screen.getByLabelText('Advantage'));
    await fireEvent.press(screen.getByLabelText('Roll a d20'));
    expect(mockMutate).toHaveBeenLastCalledWith(
      { expression: '1d20', mode: 'adv' },
      expect.anything(),
    );
    await fireEvent.press(screen.getByLabelText('Roll a d8'));
    expect(mockMutate).toHaveBeenLastCalledWith(
      { expression: '1d8', mode: 'normal' },
      expect.anything(),
    );
  });

  it('rolls a typed expression and shows a parse error', async () => {
    await renderWithTheme(<DiceScreen />);
    expect(screen.getByLabelText('Roll').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Dice expression'), '2d6+3');
    await fireEvent.press(screen.getByLabelText('Roll'));
    expect(mockMutate).toHaveBeenCalledWith(
      { expression: '2d6+3', mode: 'normal' },
      expect.anything(),
    );
    const onError = mockMutate.mock.calls[0]![1].onError as (e: unknown) => void;
    await onError(new ParseError('A die needs at least 2 sides.', 0));
    expect(await screen.findByText('A die needs at least 2 sides.')).toBeTruthy();
  });

  it('shows the last result and flags a natural 20', async () => {
    const result = rollDice('1d20+5', { nextInt: () => 19 });
    useDiceTray.setState({ last: { seq: 1, label: 'Stealth', result } });
    await renderWithTheme(<DiceScreen />);
    expect(screen.getByText('25')).toBeTruthy();
    expect(screen.getByText('Natural 20!')).toBeTruthy();
    expect(screen.getByText('No rolls yet.')).toBeTruthy();
    expect(seededRng(1)).toBeTruthy();
  });
});

describe('accessibility', () => {
  it('the screen has named controls', async () => {
    const result = rollDice('1d20+5', { nextInt: () => 9 });
    useDiceTray.setState({ last: { seq: 1, label: 'Stealth', result } });
    await renderWithTheme(<DiceScreen />);
    expectAccessible();
  });
});

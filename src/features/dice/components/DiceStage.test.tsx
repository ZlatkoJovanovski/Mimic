import '@/i18n';

import { act, fireEvent, screen } from '@testing-library/react-native';

import { seededRng } from '@/rules/dice/rng';
import { rollDice } from '@/rules/dice/roll';
import { useDiceStage } from '@/stores/dice-stage';
import { settingsDefaults, useSettings } from '@/stores/settings';
import { renderWithTheme } from '@/test/render';

import { stageFromResult } from '../stage';
import { DiceStage, TUMBLE_MS } from './DiceStage';

jest.mock('../three/load', () => ({ loadDice3D: () => null }));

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

const roll = (expression: string) => rollDice(expression, seededRng(7));

beforeEach(() => {
  jest.useFakeTimers();
  useDiceStage.setState({ roll: null });
  useSettings.setState({ ...settingsDefaults });
});
afterEach(() => jest.useRealTimers());

describe('stageFromResult', () => {
  it('lists every die with its size and whether it was kept', () => {
    const r = roll('2d20kh1+3');
    const stage = stageFromResult(r, 'Stealth');
    expect(stage.dice).toHaveLength(2);
    expect(stage.dice.map((d) => d.sides)).toEqual([20, 20]);
    expect(stage.dice.filter((d) => d.kept)).toHaveLength(1);
    expect(stage.total).toBe(r.total);
    expect(stage.label).toBe('Stealth');
  });

  it('gives each roll its own id and skips constants', () => {
    const a = stageFromResult(roll('1d6+2'));
    const b = stageFromResult(roll('1d6+2'));
    expect(b.id).toBeGreaterThan(a.id);
    expect(a.dice).toHaveLength(1);
  });
});

describe('DiceStage', () => {
  it('shows nothing until there is a roll', async () => {
    await renderWithTheme(<DiceStage />);
    expect(screen.queryByTestId('dice-stage')).toBeNull();
  });

  it('shows one die per rolled die, and the total', async () => {
    await renderWithTheme(<DiceStage />);
    const r = roll('3d6+1');
    await act(async () => useDiceStage.getState().show(r, 'Fireball'));
    expect(screen.getByTestId('dice-stage')).toBeTruthy();
    expect(screen.getByTestId('stage-die-0')).toBeTruthy();
    expect(screen.getByTestId('stage-die-2')).toBeTruthy();
    expect(screen.queryByTestId('stage-die-3')).toBeNull();
    expect(screen.getByText(String(r.total))).toBeTruthy();
    expect(screen.getByText('Fireball')).toBeTruthy();
  });

  it('settles on the real value of each die when the tumble is over', async () => {
    await renderWithTheme(<DiceStage />);
    const r = roll('1d20');
    const value = String(r.natural);
    await act(async () => useDiceStage.getState().show(r));
    await act(async () => jest.advanceTimersByTime(TUMBLE_MS + 200));
    expect(screen.getAllByText(value).length).toBeGreaterThan(0);
  });

  it('draws at most eight dice and says how many are not shown', async () => {
    await renderWithTheme(<DiceStage />);
    await act(async () => useDiceStage.getState().show(roll('12d6')));
    expect(screen.getByTestId('stage-die-7')).toBeTruthy();
    expect(screen.queryByTestId('stage-die-8')).toBeNull();
    expect(screen.getByText(/4 more dice not shown/)).toBeTruthy();
  });

  it('closes when tapped', async () => {
    await renderWithTheme(<DiceStage />);
    await act(async () => useDiceStage.getState().show(roll('1d8')));
    await fireEvent.press(screen.getByTestId('dice-stage'));
    await act(async () => jest.advanceTimersByTime(200));
    await act(async () => jest.advanceTimersByTime(49));
    expect(useDiceStage.getState().roll).not.toBeNull();
    await act(async () => jest.advanceTimersByTime(1));
    expect(useDiceStage.getState().roll).toBeNull();
  });

  it('stays on screen until it is tapped', async () => {
    await renderWithTheme(<DiceStage />);
    await act(async () => useDiceStage.getState().show(roll('1d8')));
    await act(async () => jest.advanceTimersByTime(TUMBLE_MS + 5000));
    expect(useDiceStage.getState().roll).not.toBeNull();
    expect(screen.getByTestId('dice-stage')).toBeTruthy();
  });

  it('shows a flat amount as a number straight away, with no dice to wait for', async () => {
    await renderWithTheme(<DiceStage />);
    await act(async () => useDiceStage.getState().show(roll('1+3'), 'Unarmed strike damage'));
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.queryByTestId('stage-die-0')).toBeNull();
    expect(screen.getByText('Unarmed strike damage')).toBeTruthy();
    const total = screen.getByText('4');
    expect(total.props.style).toBeDefined();
  });

  it('stays hidden when the animation is switched off', async () => {
    useSettings.getState().setDiceAnimation(false);
    await renderWithTheme(<DiceStage />);
    await act(async () => useDiceStage.getState().show(roll('1d8')));
    expect(screen.queryByTestId('dice-stage')).toBeNull();
  });
});

/** @jest-environment node */
import * as Haptics from 'expo-haptics';

import { useDiceStage } from '@/stores/dice-stage';
import { settingsDefaults, useSettings } from '@/stores/settings';
import { createTestUserDb } from '@/test/db';

import { performRoll } from './hooks/use-roll';

const mockDb = createTestUserDb();

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));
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
jest.mock('@/db/user/client', () => ({ getUserDb: () => mockDb.db }));
jest.mock('./crypto-rng', () => {
  const { createRng, mulberry32 } = jest.requireActual('@/rules/dice/rng');
  return { cryptoRng: createRng(mulberry32(1)) };
});

afterAll(() => mockDb.sqlite.close());
beforeEach(() => {
  jest.clearAllMocks();
  useSettings.setState({ ...settingsDefaults });
});

describe('dice on screen', () => {
  it('puts the roll on the dice stage, with its label', () => {
    useDiceStage.setState({ roll: null });
    const r = performRoll({ expression: '2d6', label: 'Damage' });
    const shown = useDiceStage.getState().roll;
    expect(shown?.total).toBe(r.total);
    expect(shown?.label).toBe('Damage');
    expect(shown?.dice).toHaveLength(2);
  });

  it('leaves the stage empty when the animation is off', () => {
    useDiceStage.setState({ roll: null });
    useSettings.getState().setDiceAnimation(false);
    performRoll({ expression: '1d20' });
    expect(useDiceStage.getState().roll).toBeNull();
  });
});

describe('dice vibration setting', () => {
  it('vibrates on a roll when it is on', () => {
    performRoll({ expression: '1d20' });
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  it('is silent when it is off, but still rolls and saves', () => {
    useSettings.getState().setDiceHaptics(false);
    const before = (
      mockDb.sqlite.prepare('select count(*) as n from roll_history').get() as { n: number }
    ).n;
    const r = performRoll({ expression: '2d6+1' });
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(r.total).toBeGreaterThanOrEqual(3);
    expect(mockDb.sqlite.prepare('select count(*) as n from roll_history').get()).toEqual({
      n: before + 1,
    });
  });
});

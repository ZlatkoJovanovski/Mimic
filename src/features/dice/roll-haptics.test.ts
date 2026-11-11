/** @jest-environment node */
import * as Haptics from 'expo-haptics';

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

describe('dice vibration setting', () => {
  it('vibrates on a roll when it is on', () => {
    performRoll({ expression: '1d20' });
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  it('is silent when it is off, but still rolls and saves', () => {
    useSettings.getState().setDiceHaptics(false);
    const r = performRoll({ expression: '2d6+1' });
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(r.total).toBeGreaterThanOrEqual(3);
    expect(mockDb.sqlite.prepare('select count(*) as n from roll_history').get()).toEqual({ n: 2 });
  });
});

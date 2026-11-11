import * as Haptics from 'expo-haptics';

import { settingsDefaults, useSettings } from '@/stores/settings';

import { haptic } from './haptics';

const mockMem = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (k: string) => mockMem.get(k) ?? null,
    setItemSync: (k: string, v: string) => void mockMem.set(k, v),
    removeItemSync: (k: string) => mockMem.delete(k),
  },
}));
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));

beforeEach(() => {
  jest.clearAllMocks();
  useSettings.setState({ ...settingsDefaults });
});

describe('interface haptics', () => {
  it('vibrate by default', () => {
    haptic.select();
    haptic.impact();
    haptic.success();
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  });

  it('do nothing when switched off', () => {
    useSettings.getState().setUiHaptics(false);
    haptic.select();
    haptic.impact();
    haptic.success();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it('never throw when the device cannot vibrate', async () => {
    (Haptics.impactAsync as jest.Mock).mockRejectedValueOnce(new Error('no motor'));
    expect(() => haptic.impact()).not.toThrow();
    await Promise.resolve();
  });

  it('are a separate setting from the dice vibration', () => {
    useSettings.getState().setDiceHaptics(false);
    haptic.impact();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });
});

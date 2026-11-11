import Storage from 'expo-sqlite/kv-store';

import { settingsDefaults, useSettings } from './settings';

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

describe('settings store', () => {
  it('has sensible defaults', () => {
    const s = useSettings.getState();
    expect(s.colorScheme).toBe(settingsDefaults.colorScheme);
    expect(s.encumbranceVariant).toBe('standard');
    expect(s.coinWeight).toBe(false);
    expect(s.hpMethod).toBe('average');
    expect(s.language).toBe('system');
    expect(s.autoBackup).toBe(true);
    expect(s.lastAutoBackupAt).toBeNull();
  });

  it('remembers the automatic backup choice and time', () => {
    useSettings.getState().setAutoBackup(false);
    useSettings.getState().setLastAutoBackupAt(123456);
    const saved = JSON.parse(Storage.getItemSync('mimic.settings') as string).state;
    expect(saved.autoBackup).toBe(false);
    expect(saved.lastAutoBackupAt).toBe(123456);
    useSettings.getState().setAutoBackup(true);
    useSettings.getState().setLastAutoBackupAt(null);
  });

  it('updates and persists values', () => {
    useSettings.getState().setColorScheme('dark');
    expect(useSettings.getState().colorScheme).toBe('dark');
    const raw = Storage.getItemSync('mimic.settings');
    expect(JSON.parse(raw as string).state.colorScheme).toBe('dark');
  });
});

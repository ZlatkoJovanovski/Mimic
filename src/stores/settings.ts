import Storage from 'expo-sqlite/kv-store';
import type { LanguageSetting } from '@/i18n';
import type { PaletteId } from '@/theme/tokens';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type ColorSchemeSetting = 'system' | 'light' | 'dark';
export type EncumbranceVariant = 'off' | 'standard' | 'variant';
export type HpMethod = 'average' | 'roll' | 'manual';

export interface SettingsState {
  colorScheme: ColorSchemeSetting;
  /** The accent colour scheme. */
  palette: PaletteId;
  /** The interface language: follow the phone, or a fixed one. */
  language: LanguageSetting;
  encumbranceVariant: EncumbranceVariant;
  /** Count coins toward carried weight (50 coins = 1 lb). */
  coinWeight: boolean;
  hpMethod: HpMethod;
  /** A light vibration when dice are rolled. */
  diceHaptics: boolean;
  /** Show the dice on screen and let them tumble when a roll is made. */
  diceAnimation: boolean;
  /** Shaking the phone on the Dice screen rolls the current expression. */
  shakeToRoll: boolean;
  /** Small vibrations for buttons such as slots, turns and casting. */
  uiHaptics: boolean;
  /** Save a backup file once a day in the background. */
  autoBackup: boolean;
  /** When the last automatic backup was made (ms), or null. */
  lastAutoBackupAt: number | null;
  setColorScheme: (value: ColorSchemeSetting) => void;
  setPalette: (value: PaletteId) => void;
  setLanguage: (value: LanguageSetting) => void;
  setEncumbranceVariant: (value: EncumbranceVariant) => void;
  setCoinWeight: (value: boolean) => void;
  setHpMethod: (value: HpMethod) => void;
  setDiceHaptics: (value: boolean) => void;
  setUiHaptics: (value: boolean) => void;
  setDiceAnimation: (value: boolean) => void;
  setShakeToRoll: (value: boolean) => void;
  setAutoBackup: (value: boolean) => void;
  setLastAutoBackupAt: (value: number | null) => void;
}

export const settingsDefaults = {
  colorScheme: 'system',
  palette: 'crimson',
  language: 'system',
  encumbranceVariant: 'standard',
  coinWeight: false,
  hpMethod: 'average',
  diceHaptics: true,
  uiHaptics: true,
  diceAnimation: true,
  shakeToRoll: true,
  autoBackup: true,
  lastAutoBackupAt: null,
} as const;

// Synchronous kv-store adapter so persisted settings are available on first render (no theme flash).
const syncStorage = {
  getItem: (key: string) => Storage.getItemSync(key),
  setItem: (key: string, value: string) => Storage.setItemSync(key, value),
  removeItem: (key: string) => {
    Storage.removeItemSync(key);
  },
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...settingsDefaults,
      setColorScheme: (colorScheme) => set({ colorScheme }),
      setPalette: (palette) => set({ palette }),
      setLanguage: (language) => set({ language }),
      setEncumbranceVariant: (encumbranceVariant) => set({ encumbranceVariant }),
      setCoinWeight: (coinWeight) => set({ coinWeight }),
      setHpMethod: (hpMethod) => set({ hpMethod }),
      setDiceHaptics: (diceHaptics) => set({ diceHaptics }),
      setUiHaptics: (uiHaptics) => set({ uiHaptics }),
      setDiceAnimation: (diceAnimation) => set({ diceAnimation }),
      setShakeToRoll: (shakeToRoll) => set({ shakeToRoll }),
      setAutoBackup: (autoBackup) => set({ autoBackup }),
      setLastAutoBackupAt: (lastAutoBackupAt) => set({ lastAutoBackupAt }),
    }),
    {
      name: 'mimic.settings',
      version: 1,
      storage: createJSONStorage(() => syncStorage),
      partialize: (s) => ({
        colorScheme: s.colorScheme,
        palette: s.palette,
        language: s.language,
        encumbranceVariant: s.encumbranceVariant,
        coinWeight: s.coinWeight,
        hpMethod: s.hpMethod,
        diceHaptics: s.diceHaptics,
        uiHaptics: s.uiHaptics,
        diceAnimation: s.diceAnimation,
        shakeToRoll: s.shakeToRoll,
        autoBackup: s.autoBackup,
        lastAutoBackupAt: s.lastAutoBackupAt,
      }),
    },
  ),
);

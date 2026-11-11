import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import Storage from 'expo-sqlite/kv-store';
import { initReactI18next, useTranslation } from 'react-i18next';

import en from './locales/en.json';
import mk from './locales/mk.json';

export const resources = { en: { translation: en }, mk: { translation: mk } } as const;

export const SUPPORTED_LANGUAGES = ['en', 'mk'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
/** The user's choice: follow the phone, or a fixed language. */
export type LanguageSetting = 'system' | Language;

/** The language to show: the chosen one, or the phone's if we have it, else English. */
export function resolveLanguage(setting: LanguageSetting, device: string | undefined): Language {
  if (setting !== 'system') return setting;
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(device ?? '')
    ? (device as Language)
    : 'en';
}

const deviceLanguage = (): string | undefined => {
  try {
    return getLocales()[0]?.languageCode ?? undefined;
  } catch {
    return undefined;
  }
};

/** The saved language choice, read straight from storage so the first screen is already translated. */
function savedSetting(): LanguageSetting {
  try {
    const raw = Storage.getItemSync('mimic.settings');
    const value = raw
      ? (JSON.parse(raw) as { state?: { language?: string } }).state?.language
      : undefined;
    return value === 'en' || value === 'mk' ? value : 'system';
  } catch {
    return 'system';
  }
}

export const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: resolveLanguage(savedSetting(), deviceLanguage()),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

/** Switch the interface language. Screens that use `useT()` update by themselves. */
export function applyLanguage(setting: LanguageSetting): Promise<unknown> {
  return i18n.changeLanguage(resolveLanguage(setting, deviceLanguage()));
}

/** Translation hook: `const t = useT(); t('tabs.characters')`. */
export function useT() {
  return useTranslation().t;
}

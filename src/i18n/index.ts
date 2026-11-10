import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import en from './locales/en.json';

export const resources = { en: { translation: en } } as const;

const deviceLanguage = getLocales()[0]?.languageCode ?? 'en';

export const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

/** Translation hook: `const t = useT(); t('tabs.characters')`. */
export function useT() {
  return useTranslation().t;
}

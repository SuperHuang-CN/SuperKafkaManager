import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import enUS from './resources/en-US';
import zhCN from './resources/zh-CN';
import { defaultLanguage, normalizeLanguage, supportedLanguages } from './types';

export const LANGUAGE_STORAGE_KEY = 'super-kafka-manager:language';
const LEGACY_LANGUAGE_STORAGE_KEY = 'awalon-kafka-manager:language';

export const resources = {
  'en-US': enUS,
  'zh-CN': zhCN
} as const;

migrateLanguageStorage();

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: defaultLanguage,
    supportedLngs: [...supportedLanguages],
    load: 'currentOnly',
    defaultNS: 'common',
    ns: Object.keys(enUS),
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
      caches: ['localStorage'],
      convertDetectedLanguage: normalizeLanguage
    },
    interpolation: {
      escapeValue: false
    },
    react: {
      useSuspense: false
    }
  });

export default i18n;

function migrateLanguageStorage() {
  if (typeof window === 'undefined') {
    return;
  }
  const currentLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  const legacyLanguage = window.localStorage.getItem(LEGACY_LANGUAGE_STORAGE_KEY);
  if (!currentLanguage && legacyLanguage) {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, legacyLanguage);
    window.localStorage.removeItem(LEGACY_LANGUAGE_STORAGE_KEY);
  }
}

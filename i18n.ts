// Must run before i18next starts: Hermes has no Intl.PluralRules, and counts would show as raw keys.
import 'intl-pluralrules';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import en from '@/locales/en.json';
import ko from '@/locales/ko.json';

const resources = {
  en: { translation: en },
  ko: { translation: ko },
} as const;

// Only a language the app has: dates and zone names follow it too.
const deviceLanguage = Localization.getLocales()[0]?.languageCode === 'ko' ? 'ko' : 'en';

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: deviceLanguage,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });

export default i18n;

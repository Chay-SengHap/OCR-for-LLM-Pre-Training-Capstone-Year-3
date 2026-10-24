import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import en from './locales/en.json';
import km from './locales/km.json';

const resources = {
  en: {
    translation: en,
  },
  km: {
    translation: km,
  },
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    supportedLngs: ['en', 'km'],
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'i18nextLng',
    },
    interpolation: {
      escapeValue: false, // React already escapes values to prevent XSS
    },
  });

// Keep document language and dir updated
i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
  document.documentElement.setAttribute('data-lang', lng);
});

export default i18n;

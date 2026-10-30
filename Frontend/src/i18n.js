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
const updateHtmlLang = (lng) => {
  const resolved = lng || i18n.resolvedLanguage || i18n.language || 'en';
  document.documentElement.lang = resolved;
  document.documentElement.setAttribute('data-lang', resolved);
};

updateHtmlLang(i18n.resolvedLanguage || i18n.language);
i18n.on('languageChanged', updateHtmlLang);

export default i18n;

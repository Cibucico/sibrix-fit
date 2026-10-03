import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import af from './locales/af.json';
import en from './locales/en.json';
import st from './locales/st.json';
import xh from './locales/xh.json';
import zu from './locales/zu.json';
import { isLanguage, type Language } from './languages';

export { LANGUAGES, isLanguage, type Language } from './languages';

/** Best supported language for this device, falling back to English. */
export function deviceLanguage(): Language {
  for (const locale of getLocales()) {
    if (isLanguage(locale.languageCode)) return locale.languageCode;
  }
  return 'en';
}

// Our own instance; initReactI18next registers it for useTranslation().
const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    zu: { translation: zu },
    xh: { translation: xh },
    af: { translation: af },
    st: { translation: st },
  },
  lng: deviceLanguage(),
  fallbackLng: 'en',
  // Untranslated keys are "" in zu/xh/af/st; show English instead of a blank.
  returnEmptyString: false,
  interpolation: { escapeValue: false },
});

export function setLanguage(lang: Language): void {
  if (i18n.language !== lang) void i18n.changeLanguage(lang);
}

export default i18n;

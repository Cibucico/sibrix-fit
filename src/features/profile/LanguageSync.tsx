import { useEffect } from 'react';

import { setLanguage } from '../../i18n';
import { useProfile } from './hooks';

/** Applies the language saved in the profile whenever it loads or changes. */
export function LanguageSync() {
  const { data: profile } = useProfile();
  const language = profile?.language;
  useEffect(() => {
    if (language) setLanguage(language);
  }, [language]);
  return null;
}

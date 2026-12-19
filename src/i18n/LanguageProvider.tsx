import { useLocales } from 'expo-localization';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';

import { resolveLanguage, type LanguagePick } from './language';
import { loadStartupLanguagePick, saveLanguagePick } from './languageStorage';
import { setCurrentMessages } from './messages';
import { LanguageContext } from './useMessages';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const locales = useLocales();
  // Undefined until the phone's copy is read; the splash stays up until then.
  const [pick, setPick] = useState<LanguagePick>();

  const phoneLanguages = locales.map((locale) => locale.languageCode);
  const phoneLanguage = resolveLanguage('system', phoneLanguages);
  const language = resolveLanguage(pick ?? 'system', phoneLanguages);

  useEffect(() => {
    loadStartupLanguagePick().then((stored) => setPick((current) => current ?? stored));
  }, []);

  // A layout effect, so messages() has switched before any screen's own effects run.
  useLayoutEffect(() => {
    setCurrentMessages(language);
  }, [language]);

  const setLanguage = useCallback((next: LanguagePick) => {
    setPick(next);
    saveLanguagePick(next);
  }, []);

  const value = useMemo(
    () => ({ language, pick: pick ?? 'system', phoneLanguage, setLanguage }),
    [language, pick, phoneLanguage, setLanguage],
  );

  if (pick === undefined) {
    return null;
  }

  return <LanguageContext value={value}>{children}</LanguageContext>;
}

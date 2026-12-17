import { createContext, useContext } from 'react';

import type { Language, LanguagePick } from './language';
import { dictionaries } from './messages';

type LanguageValue = {
  language: Language;
  setLanguage: (pick: LanguagePick) => void;
};

// English without a provider, so a component test needs no wrapper.
export const LanguageContext = createContext<LanguageValue>({
  language: 'en',
  setLanguage: () => undefined,
});

export function useLanguage() {
  return useContext(LanguageContext);
}

// The words on screen; a component that uses them draws again when the language changes.
export function useMessages() {
  return dictionaries[useLanguage().language];
}

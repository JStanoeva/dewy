import { bg } from './bg';
import { en, type Messages } from './en';
import type { Language } from './language';

export const dictionaries: Record<Language, Messages> = { en, bg };

let current: Messages = en;

// For code outside components, like services and mutation callbacks; components use useMessages().
export function messages(): Messages {
  return current;
}

// Only LanguageProvider calls this, when the language on screen changes.
export function setCurrentMessages(language: Language) {
  current = dictionaries[language];
}

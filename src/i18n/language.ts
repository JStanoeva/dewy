// 'system' is the phone's language, and the default.
export const languagePicks = ['system', 'en', 'bg'] as const;

export type LanguagePick = (typeof languagePicks)[number];
export type Language = Exclude<LanguagePick, 'system'>;

// Each language is named in itself, so its speakers find it whatever language Dewy is in.
export const languageNames: Record<Language, string> = { en: 'English', bg: 'Български' };

export function parseLanguagePick(value: unknown): LanguagePick {
  return languagePicks.find((pick) => pick === value) ?? 'system';
}

// The phone lists its languages in the user's order, so the first one Dewy speaks wins; otherwise English.
export function resolveLanguage(
  pick: LanguagePick,
  phoneLanguages: readonly (string | null)[],
): Language {
  if (pick !== 'system') {
    return pick;
  }
  return phoneLanguages.find((code) => code === 'en' || code === 'bg') ?? 'en';
}

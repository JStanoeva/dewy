import { Lora_400Regular_Italic } from '@expo-google-fonts/lora/400Regular_Italic';
import { Lora_500Medium } from '@expo-google-fonts/lora/500Medium';
import { Lora_500Medium_Italic } from '@expo-google-fonts/lora/500Medium_Italic';
import { NunitoSans_400Regular } from '@expo-google-fonts/nunito-sans/400Regular';
import { NunitoSans_400Regular_Italic } from '@expo-google-fonts/nunito-sans/400Regular_Italic';
import { NunitoSans_500Medium } from '@expo-google-fonts/nunito-sans/500Medium';
import { NunitoSans_600SemiBold } from '@expo-google-fonts/nunito-sans/600SemiBold';
import { NunitoSans_700Bold } from '@expo-google-fonts/nunito-sans/700Bold';

import type { Language } from '@/i18n/language';
import { useLanguage } from '@/i18n/useMessages';

const english = {
  display: 'Fraunces_500Medium',
  displayItalic: 'Fraunces_500Medium_Italic',
  displayItalicRegular: 'Fraunces_400Regular_Italic',
  body: 'DMSans_400Regular',
  bodyItalic: 'DMSans_400Regular_Italic',
  bodyMedium: 'DMSans_500Medium',
  bodySemiBold: 'DMSans_600SemiBold',
  bodyBold: 'DMSans_700Bold',
} as const;

export type FontSet = Record<keyof typeof english, string>;

// Bulgarian draws in Fraunces' and DM Sans' look-alikes, face for face.
export const fontSets: Record<Language, FontSet> = {
  en: english,
  bg: {
    display: 'Lora_500Medium',
    displayItalic: 'Lora_500Medium_Italic',
    displayItalicRegular: 'Lora_400Regular_Italic',
    body: 'NunitoSans_400Regular',
    bodyItalic: 'NunitoSans_400Regular_Italic',
    bodyMedium: 'NunitoSans_500Medium',
    bodySemiBold: 'NunitoSans_600SemiBold',
    bodyBold: 'NunitoSans_700Bold',
  },
};

// The English files carry Lora's and Nunito Sans' Cyrillic for names typed in Bulgarian (assets/fonts/merge_cyrillic.py).
export const fontAssets = {
  [english.display]: require('../../assets/fonts/Fraunces_500Medium.ttf'),
  [english.displayItalic]: require('../../assets/fonts/Fraunces_500Medium_Italic.ttf'),
  [english.displayItalicRegular]: require('../../assets/fonts/Fraunces_400Regular_Italic.ttf'),
  [english.body]: require('../../assets/fonts/DMSans_400Regular.ttf'),
  [english.bodyItalic]: require('../../assets/fonts/DMSans_400Regular_Italic.ttf'),
  [english.bodyMedium]: require('../../assets/fonts/DMSans_500Medium.ttf'),
  [english.bodySemiBold]: require('../../assets/fonts/DMSans_600SemiBold.ttf'),
  [english.bodyBold]: require('../../assets/fonts/DMSans_700Bold.ttf'),
  Lora_500Medium,
  Lora_500Medium_Italic,
  Lora_400Regular_Italic,
  NunitoSans_400Regular,
  NunitoSans_400Regular_Italic,
  NunitoSans_500Medium,
  NunitoSans_600SemiBold,
  NunitoSans_700Bold,
};

// The faces of the language on screen; text styles take fontFamily from here, like colours from useDewyTheme().
export function useDewyFonts() {
  return fontSets[useLanguage().language];
}

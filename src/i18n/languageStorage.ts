import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseLanguagePick, type LanguagePick } from './language';

// One key for the phone, kept on logout, so Auth already speaks the picked language.
const languageKey = 'dewy.language';

const startupCapMs = 1000;

// The phone's language when nothing is stored or it can't be read.
export async function loadLanguagePick(): Promise<LanguagePick> {
  try {
    return parseLanguagePick(await AsyncStorage.getItem(languageKey));
  } catch {
    return 'system';
  }
}

// The splash waits for this, so a read that never answers falls back to the phone's language after the cap.
export function loadStartupLanguagePick(capMs = startupCapMs): Promise<LanguagePick> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve('system'), capMs);
    loadLanguagePick().then((stored) => {
      clearTimeout(timer);
      resolve(stored);
    });
  });
}

// Best effort: if the phone can't save it, the pick still holds until Dewy closes.
export async function saveLanguagePick(pick: LanguagePick): Promise<void> {
  try {
    await AsyncStorage.setItem(languageKey, pick);
  } catch {
    // Nothing to do; the next start follows the phone's language.
  }
}

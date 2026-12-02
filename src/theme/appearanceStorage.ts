import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseAppearance, type Appearance } from './appearance';

// One key for the phone, so Auth shows the last pick before anyone logs in.
const appearanceKey = 'dewy.appearance';

const startupCapMs = 1000;

// The phone's copy of the pick; null when nothing is stored or it can't be read.
export async function loadAppearance(): Promise<Appearance | null> {
  try {
    const stored = await AsyncStorage.getItem(appearanceKey);
    return stored === null ? null : parseAppearance(stored);
  } catch {
    return null;
  }
}

// The splash waits for this, so a read that never answers falls back to Dewy after the cap; a later answer is ignored.
export function loadStartupAppearance(capMs = startupCapMs): Promise<Appearance> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve('auto'), capMs);
    loadAppearance().then((stored) => {
      clearTimeout(timer);
      resolve(stored ?? 'auto');
    });
  });
}

// Best effort: if the phone can't save it, the pick still holds on screen and on the account.
export async function saveAppearance(appearance: Appearance): Promise<void> {
  try {
    await AsyncStorage.setItem(appearanceKey, appearance);
  } catch {
    // Nothing to do; the next start falls back to Dewy until the account's pick arrives.
  }
}

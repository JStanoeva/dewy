import * as SystemUI from 'expo-system-ui';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AppState, useColorScheme } from 'react-native';

import { useAuth } from '@/features/auth/providers/AuthProvider';
import { useProfile } from '@/features/profile/hooks/useProfile';
import type { LocalDate } from '@/utils/localDate';

import { resolvePalette, type Appearance } from './appearance';
import { loadStartupAppearance, saveAppearance } from './appearanceStorage';
import { palettes, type Palette, type PaletteName } from './palettes';
import { followClock, pickRitual, type Period } from './period';

// The colours follow the Appearance pick, never Today's switch.
type ThemeValue = {
  palette: Palette;
  paletteName: PaletteName;
  // The clock's half of the day, for the greeting and the Today tab icon, whatever the pick.
  clockPeriod: Period;
  appearance: Appearance;
  setAppearance: (appearance: Appearance) => void;
  // The signed-in account whose saved pick the colours already follow; null before its profile loads.
  appearanceUserId: string | null;
};

type RitualValue = {
  ritualPeriod: Period;
  // Set in the same clock read as the ritual, so Today's day always belongs to the ritual it shows.
  ritualDate: LocalDate;
  setRitualPeriod: (period: Period) => void;
};

type AppliedPick = { userId: string; theme: Appearance };

const ThemeContext = createContext<ThemeValue | null>(null);
// The ritual Today shows and its day, kept apart so a switch doesn't redraw every screen.
const RitualContext = createContext<RitualValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const profile = useProfile(session !== null);
  const account = profile.data?.id === userId ? profile.data : undefined;
  const [state, setState] = useState(() => followClock(null));
  // Undefined until the phone's copy is read; the splash stays up until then.
  const [appearance, setAppearanceState] = useState<Appearance>();
  // The account's saved pick last applied, so only a change to it (a login, another phone) wins over the phone's.
  const [applied, setApplied] = useState<AppliedPick | null>(null);
  const systemScheme = useColorScheme();

  // Adopted while rendering, so the screens below never draw a frame in the old colours.
  if (account && (applied?.userId !== account.id || applied.theme !== account.theme)) {
    setApplied({ userId: account.id, theme: account.theme });
    setAppearanceState(account.theme);
  }
  // The next login, even of the same account, applies its pick again.
  if (userId === null && applied !== null) {
    setApplied(null);
  }

  const paletteName = resolvePalette(appearance ?? 'auto', state.clock, systemScheme);

  useEffect(() => {
    loadStartupAppearance().then((stored) => setAppearanceState((current) => current ?? stored));
  }, []);

  // The phone's copy follows the account, so Auth shows its pick after a logout.
  useEffect(() => {
    if (applied) {
      saveAppearance(applied.theme);
    }
  }, [applied]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') {
        setState((current) => followClock(current));
      }
    });
    return () => subscription.remove();
  }, []);

  // Android shows the window's own background behind screens while they animate.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palettes[paletteName].background);
  }, [paletteName]);

  const setRitualPeriod = useCallback((next: Period) => {
    setState(pickRitual(next));
  }, []);

  const setAppearance = useCallback((next: Appearance) => {
    setAppearanceState(next);
    saveAppearance(next);
  }, []);

  const appearanceUserId = applied?.userId ?? null;
  const theme = useMemo(
    () => ({
      palette: palettes[paletteName],
      paletteName,
      clockPeriod: state.clock,
      appearance: appearance ?? 'auto',
      setAppearance,
      appearanceUserId,
    }),
    [paletteName, state.clock, appearance, setAppearance, appearanceUserId],
  );
  const ritual = useMemo(
    () => ({ ritualPeriod: state.ritual, ritualDate: state.ritualDate, setRitualPeriod }),
    [state.ritual, state.ritualDate, setRitualPeriod],
  );

  if (appearance === undefined) {
    return null;
  }

  return (
    <ThemeContext value={theme}>
      <RitualContext value={ritual}>{children}</RitualContext>
    </ThemeContext>
  );
}

export function useDewyTheme() {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error('useDewyTheme must be used inside ThemeProvider');
  }
  return value;
}

export function useRitualPeriod() {
  const value = useContext(RitualContext);
  if (!value) {
    throw new Error('useRitualPeriod must be used inside ThemeProvider');
  }
  return value;
}

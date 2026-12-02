import type { ColorSchemeName } from 'react-native';

import type { PaletteName } from './palettes';
import type { Period } from './period';

// 'auto' is Dewy's own pick, colours by the clock; it is also the database default.
export const appearances = ['auto', 'light', 'dark', 'system'] as const;

export type Appearance = (typeof appearances)[number];

// The profile feeds the root gate, so a value this version does not know counts as Dewy instead of failing.
export function parseAppearance(value: unknown): Appearance {
  return appearances.find((appearance) => appearance === value) ?? 'auto';
}

// Only the colours follow the pick; the ritual, its day and the greeting keep the clock.
export function resolvePalette(
  appearance: Appearance,
  clock: Period,
  systemScheme: ColorSchemeName | null,
): PaletteName {
  switch (appearance) {
    case 'light':
      return 'morning';
    case 'dark':
      return 'evening';
    case 'system':
      return systemScheme === 'dark' ? 'evening' : 'morning';
    case 'auto':
      return clock;
  }
}

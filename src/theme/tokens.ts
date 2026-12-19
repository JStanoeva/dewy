export const fontSizes = {
  wordmark: 52,
  progressCount: 40,
  titleLarge: 34,
  streakCount: 34,
  title: 32,
  formTitle: 30,
  avatarInitial: 30,
  profileName: 28,
  authTitle: 26,
  statCount: 26,
  section: 22,
  subSection: 20,
  button: 16,
  bodyLarge: 16,
  body: 15,
  secondary: 14,
  meta: 13,
  kicker: 12,
  label: 11,
} as const;

export const letterSpacings = {
  wordmark: -1.04,
  title: -0.3,
  kicker: 1.4,
  label: 0.9,
  section: 0.78,
  sectionLabel: 1.2,
  tag: 0.44,
} as const;

export const radii = {
  pill: 999,
  sheet: 32,
  tabBar: 28,
  productCard: 24,
  card: 22,
  detailCard: 20,
  option: 18,
  input: 16,
  banner: 16,
  tile: 14,
} as const;

export const spacing = {
  hairline: 2,
  xxs: 4,
  snug: 6,
  xs: 8,
  sm: 10,
  md: 12,
  lg: 14,
  xl: 16,
  xxl: 20,
  screen: 24,
} as const;

export const minTouchTarget = 44;

// Text in fixed-width tiles and fields stops growing at this font scale, the largest at which all of it fits a 360dp screen.
export const fixedWidthMaxFontScale = 1.1;

// The narrowest screen the layouts are sized for; below it, text in fixed-width tiles may have to shrink.
export const smallestDesignWidth = 360;

// Bottom padding that stops Android cutting display tails (g, y, p, and Cyrillic р у ф д щ ц); always pair it with marginBottom: -descenderRoom so nothing moves.
export const descenderRoom = 16;

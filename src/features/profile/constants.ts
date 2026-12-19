import type { Palette } from '@/theme/palettes';

// Skin details in form order; the database checks the same values.
export const skinTypes = ['dry', 'normal', 'oily', 'combination'] as const;
export const skinConcerns = [
  'sensitivity',
  'redness',
  'breakouts',
  'dark_spots',
  'fine_lines',
  'dry_patches',
] as const;
export const skinGoals = ['hydration', 'glow', 'even_tone', 'calm', 'clear', 'smooth'] as const;

export type SkinType = (typeof skinTypes)[number];
export type SkinConcern = (typeof skinConcerns)[number];
export type SkinGoal = (typeof skinGoals)[number];

// The two halves of each type's swatch, as palette colours.
export const skinSwatches: Record<SkinType, readonly [keyof Palette, keyof Palette]> = {
  dry: ['peach', 'peach'],
  normal: ['rose', 'rose'],
  oily: ['mauve', 'mauve'],
  combination: ['salmon', 'mauve'],
};

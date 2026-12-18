import type { BottleShape } from '@/components/BottleIllustration';

export const productStatuses = ['owned', 'wishlist'] as const;

export const categories = [
  'cleanser',
  'exfoliant',
  'toner',
  'mist',
  'serum',
  'moisturizer',
  'spf',
  'mask',
] as const;

export type Category = (typeof categories)[number];

export const paoMonthsOptions = [3, 6, 12, 24] as const;

// The Packaging tiles in form order; the database checks the same five values.
export const packagings = [
  'dropper',
  'pump',
  'jar',
  'tube',
  'spray',
] as const satisfies readonly BottleShape[];

// The Key actives chips in form order; the database checks the same four values.
export const actives = ['retinoid', 'vitc', 'acids', 'bpo'] as const;

export type Active = (typeof actives)[number];

// How full the bottle was when the count started; the database checks the same four values.
export const fullnessValues = [1, 0.75, 0.5, 0.25] as const;

export type Fullness = (typeof fullnessValues)[number];

type CategoryDetails = {
  bottle: BottleShape;
  defaultDurationSeconds: number;
  // A typical single use, in ml, for the uses-left estimate.
  doseMl: number;
};

// `bottle` is a new product's default packaging; 008's trigger repeats this mapping for older app versions.
export const categoryDetails: Record<Category, CategoryDetails> = {
  cleanser: {
    bottle: 'pump',
    defaultDurationSeconds: 60,
    doseMl: 1,
  },
  exfoliant: {
    bottle: 'tube',
    defaultDurationSeconds: 30,
    doseMl: 1,
  },
  toner: {
    bottle: 'pump',
    defaultDurationSeconds: 20,
    doseMl: 1,
  },
  mist: {
    bottle: 'spray',
    defaultDurationSeconds: 10,
    doseMl: 0.5,
  },
  serum: {
    bottle: 'dropper',
    defaultDurationSeconds: 60,
    doseMl: 0.3,
  },
  moisturizer: {
    bottle: 'jar',
    defaultDurationSeconds: 45,
    doseMl: 0.5,
  },
  spf: {
    bottle: 'tube',
    defaultDurationSeconds: 60,
    doseMl: 1.2,
  },
  mask: { bottle: 'jar', defaultDurationSeconds: 600, doseMl: 3 },
};

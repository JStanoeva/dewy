import { needsAttention } from '@/features/products/utils/needsAttention';

const today = '2026-11-25';

// A full 30 ml cleanser holds 30 uses (1 ml a use), opened recently with a 12-month PAO.
const cleanser = {
  id: 'oat',
  status: 'owned' as const,
  openedOn: '2026-11-01',
  paoMonths: 12,
  sizeMl: 30,
  startFraction: 1 as const,
  category: 'cleanser' as const,
};

// Opened 25 May 2026 with a 6-month PAO: expires today.
const expiring = { ...cleanser, id: 'retinal', openedOn: '2026-05-25', paoMonths: 6 };

describe('needsAttention', () => {
  it('is false for a fresh, full bottle', () => {
    expect(needsAttention(cleanser, { oat: 0 }, 5, today)).toBe(false);
  });

  it('is true for expiring soon, expired included', () => {
    const expired = { ...expiring, id: 'old', openedOn: '2025-01-10' };
    expect(needsAttention(expiring, {}, 5, today)).toBe(true);
    expect(needsAttention(expired, {}, 5, today)).toBe(true);
  });

  it('is true for running low at the threshold', () => {
    expect(needsAttention(cleanser, { oat: 25 }, 5, today)).toBe(true);
    expect(needsAttention(cleanser, { oat: 24 }, 5, today)).toBe(false);
  });

  it('respects the account threshold', () => {
    expect(needsAttention(cleanser, { oat: 20 }, 10, today)).toBe(true);
    expect(needsAttention(cleanser, { oat: 20 }, 3, today)).toBe(false);
  });

  it('is true for a product that is both expiring and running low', () => {
    expect(needsAttention(expiring, { retinal: 29 }, 5, today)).toBe(true);
  });

  it('is true for a product that is both expired and running low', () => {
    const expired = { ...expiring, openedOn: '2025-01-10' };
    expect(needsAttention(expired, { retinal: 29 }, 5, today)).toBe(true);
  });

  it('ignores the wishlist', () => {
    const wish = { ...expiring, status: 'wishlist' as const };
    expect(needsAttention(wish, { retinal: 29 }, 5, today)).toBe(false);
  });

  it('never treats a bottle without a size as running low', () => {
    expect(needsAttention({ ...cleanser, sizeMl: null }, { oat: 100 }, 5, today)).toBe(false);
  });

  it('treats a product missing from loaded counts as unused', () => {
    const tiny = { ...cleanser, id: 'mini', sizeMl: 4 };
    expect(needsAttention(tiny, {}, 5, today)).toBe(true);
  });

  it('checks only expiring while the use counts are missing', () => {
    const low = { ...cleanser, sizeMl: 4 };
    expect(needsAttention(low, undefined, 5, today)).toBe(false);
    expect(needsAttention(expiring, undefined, 5, today)).toBe(true);
  });
});

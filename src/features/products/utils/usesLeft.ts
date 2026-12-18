import { categoryDetails, type Category, type Fullness } from '@/features/products/constants';
import type { Product } from '@/features/products/types';
import type { RoutineStep } from '@/features/routines/types';
import type { Messages } from '@/i18n/en';

// Running low's number before the profile has loaded; every account starts with it.
export const defaultLowUsesThreshold = 5;

// Uses in the bottle when the count starts: size × fullness ÷ the type's typical dose, rounded.
export function getStartingUses(sizeMl: number, startFraction: Fullness, category: Category) {
  return Math.round((sizeMl * startFraction) / categoryDetails[category].doseMl);
}

// A save restarts the count from that moment only with a size and a picked fullness.
export function restartsCount({
  sizeMl,
  startFraction,
}: {
  sizeMl: number | null;
  startFraction: Fullness | null;
}) {
  return sizeMl !== null && startFraction !== null;
}

// Null without a size, because Dewy isn't tracking the amount then.
export function getUsesLeft(
  product: Pick<Product, 'sizeMl' | 'startFraction' | 'category'>,
  uses: number,
): number | null {
  if (product.sizeMl === null) {
    return null;
  }
  return Math.max(
    0,
    getStartingUses(product.sizeMl, product.startFraction, product.category) - uses,
  );
}

// How full the bottle is against a full one; empty when a full bottle holds no whole use.
export function getAmountProgress(sizeMl: number, category: Category, usesLeft: number) {
  const fullUses = getStartingUses(sizeMl, 1, category);
  return fullUses === 0 ? 0 : Math.min(1, usesLeft / fullUses);
}

// Each step's days added up: one daily ritual is 7 a week, both rituals 14.
export function usesPerWeek(steps: readonly Pick<RoutineStep, 'weekdays'>[]) {
  return steps.reduce((sum, step) => sum + new Set(step.weekdays).size, 0);
}

function rateLabel(perWeek: number, { amount }: Messages) {
  const everyDay = perWeek === 7 || perWeek === 14;
  return everyDay ? amount.usesADay(perWeek / 7) : amount.usesAWeek(perWeek);
}

function timeLabel(days: number, { durations }: Messages) {
  if (days < 14) {
    return durations.days(days);
  }
  if (days < 91) {
    return durations.weeks(Math.round(days / 7));
  }
  return durations.months(Math.round(days / 30.44));
}

// "30 ml · about 6 weeks at 1 use a day", or just the size when it's in no ritual or nothing is left.
export function amountFooter(
  sizeMl: number,
  usesLeft: number,
  perWeek: number,
  messages: Messages,
): string {
  const size = messages.amount.size(sizeMl);
  if (perWeek === 0 || usesLeft === 0) {
    return size;
  }
  const days = Math.round((usesLeft * 7) / perWeek);
  const lasts = messages.amount.lasts(timeLabel(days, messages), rateLabel(perWeek, messages));
  return `${size} · ${lasts}`;
}

// The threshold is the account's Running low setting (3, 5, 10 or 20 uses).
export function isRunningLow(usesLeft: number, threshold: number) {
  return usesLeft <= threshold;
}

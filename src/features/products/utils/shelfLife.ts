import type { Messages } from '@/i18n/en';
import {
  addMonths,
  daysBetween,
  formatDayMonth,
  formatLocalDate,
  toLocalDate,
  type LocalDate,
} from '@/utils/localDate';

export type ShelfLife = {
  expiresOn: LocalDate;
  daysLeft: number;
  totalDays: number;
  progress: number;
  isExpiringSoon: boolean;
};

const expiringSoonDays = 30;
const averageMonthDays = 30.44;

export function shelfLifeLabel(daysLeft: number, { shelfLife }: Messages): string {
  if (daysLeft < 0) {
    return shelfLife.expired;
  }
  if (daysLeft === 0) {
    return shelfLife.expiresToday;
  }
  if (daysLeft < 7) {
    return shelfLife.useWithinDays(daysLeft);
  }
  if (daysLeft <= expiringSoonDays) {
    // Capped at 4, so 30 days never reads longer than the "1 month left" shown the day before.
    return shelfLife.useWithinWeeks(Math.min(4, Math.ceil(daysLeft / 7)));
  }
  return shelfLife.monthsLeft(Math.round(daysLeft / averageMonthDays));
}

export function getShelfLife(
  openedOn: LocalDate | null,
  paoMonths: number | null,
  today: LocalDate,
): ShelfLife | null {
  if (openedOn === null || paoMonths === null) {
    return null;
  }
  const expiresOn = addMonths(openedOn, paoMonths);
  const daysLeft = daysBetween(today, expiresOn);
  const totalDays = daysBetween(openedOn, expiresOn);
  return {
    expiresOn,
    daysLeft,
    totalDays,
    progress: Math.min(1, Math.max(0, daysLeft / totalDays)),
    isExpiringSoon: daysLeft <= expiringSoonDays,
  };
}

// "Saved 12 Oct", with the year only when it was saved in an earlier year.
export function savedLabel(createdAt: string, today: LocalDate, messages: Messages): string {
  const savedOn = toLocalDate(new Date(createdAt));
  const isEarlierYear = savedOn.slice(0, 4) < today.slice(0, 4);
  return messages.shelfLife.savedOn(
    (isEarlierYear ? formatLocalDate : formatDayMonth)(savedOn, messages),
  );
}

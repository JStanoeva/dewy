import type { NudgeSettings } from '@/features/profile/types';
import type { Messages } from '@/i18n/en';
import type { Language } from '@/i18n/language';

// The options each nudge offers; times as the database returns them.
export const morningTimes: readonly string[] = ['07:00:00', '07:30:00', '08:00:00', '08:30:00'];
export const eveningTimes: readonly string[] = ['21:00:00', '21:30:00', '22:00:00', '22:30:00'];
export const expiryLeadDays: readonly number[] = [3, 7, 14, 30];
export const lowUsesThresholds: readonly number[] = [3, 5, 10, 20];

// "3 days", "1 week", "2 weeks" or "1 month".
export function leadLabel(days: number, { durations }: Messages) {
  if (days === 30) {
    return durations.months(1);
  }
  return days % 7 === 0 ? durations.weeks(days / 7) : durations.days(days);
}

// "седмица" and "употреби" are wider than a tile, so Bulgarian tiles count in days and show the uses as a number.
export function leadOptionLabel(days: number, messages: Messages, language: Language) {
  return language === 'bg' ? messages.durations.days(days) : leadLabel(days, messages);
}

export function usesOptionLabel(uses: number, { amount }: Messages, language: Language) {
  return language === 'bg' ? String(uses) : amount.uses(uses);
}

export type NudgeKind = 'morning' | 'evening' | 'expiry' | 'low';

// Step 3 starts with every nudge on, at the drawn choices.
export const defaultNudges: NudgeSettings = {
  morningReminderEnabled: true,
  morningReminderTime: '08:00:00',
  eveningReminderEnabled: true,
  eveningReminderTime: '21:30:00',
  expiryAlertsEnabled: true,
  expiryLeadDays: 14,
  lowAlertsEnabled: true,
  lowUsesThreshold: 5,
};

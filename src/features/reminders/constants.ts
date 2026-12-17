import type { NudgeSettings } from '@/features/profile/types';
import type { Messages } from '@/i18n/en';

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

export function usesLabel(uses: number) {
  return `${uses} uses`;
}

export type NudgeKind = 'morning' | 'evening' | 'expiry' | 'low';

export const nudgeLabels: Record<NudgeKind, { label: string; optionsLabel: string }> = {
  morning: { label: 'Morning ritual', optionsLabel: 'Morning reminder time' },
  evening: { label: 'Evening ritual', optionsLabel: 'Evening reminder time' },
  expiry: { label: 'Expiring soon', optionsLabel: 'How early to warn about expiry' },
  low: { label: 'Running low', optionsLabel: 'When to warn about running low' },
};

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

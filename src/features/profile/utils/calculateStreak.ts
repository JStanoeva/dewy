import type { WeekdayHistoryEntry } from '@/features/routines/types';
import type { RitualStamp } from '@/features/today/services/ritualDayService';
import { addDays, isoWeekday, type LocalDate } from '@/utils/localDate';

export type StreakDay = { date: LocalDate; morningDone: boolean; eveningDone: boolean };

export type Streak = { current: number; best: number; last7: StreakDay[] };

// history is oldest first. A stampless past day is off when its weekday had no step at its start or at its end.
function isDayOff(date: LocalDate, history: readonly WeekdayHistoryEntry[]): boolean {
  const weekday = isoWeekday(date);
  const atStart = history.findLast((entry) => entry.effectiveFrom < date);
  const atEnd = history.findLast((entry) => entry.effectiveFrom <= date);
  const dueAtStart = atStart !== undefined && atStart.weekdays.includes(weekday);
  const dueAtEnd = atEnd !== undefined && atEnd.weekdays.includes(weekday);
  return !dueAtStart || !dueAtEnd;
}

// A day counts when either ritual has its done stamp; days off are skipped and a missed day ends the run.
export function calculateStreak(
  stamps: readonly RitualStamp[],
  today: LocalDate,
  weekdayHistory: readonly WeekdayHistoryEntry[],
): Streak {
  const mornings = new Set<LocalDate>();
  const evenings = new Set<LocalDate>();
  for (const stamp of stamps) {
    if (stamp.localDate > today) {
      continue;
    }
    if (stamp.period === 'morning') {
      mornings.add(stamp.localDate);
    } else {
      evenings.add(stamp.localDate);
    }
  }

  const last7 = [-6, -5, -4, -3, -2, -1, 0].map((offset) => {
    const date = addDays(today, offset);
    return { date, morningDone: mornings.has(date), eveningDone: evenings.has(date) };
  });

  const doneDates = [...mornings, ...evenings].sort();
  if (doneDates.length === 0) {
    return { current: 0, best: 0, last7 };
  }

  const history = [...weekdayHistory].sort((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom),
  );
  let run = 0;
  let best = 0;
  // Walks forward from the oldest stamp, so the run left after today is the current streak.
  for (let date = doneDates[0]; date <= today; date = addDays(date, 1)) {
    if (mornings.has(date) || evenings.has(date)) {
      run += 1;
      best = Math.max(best, run);
    } else if (date < today && !isDayOff(date, history)) {
      run = 0;
    }
  }
  return { current: run, best, last7 };
}

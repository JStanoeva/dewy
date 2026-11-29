import { calculateStreak, type StreakDay } from '@/features/profile/utils/calculateStreak';
import type { WeekdayHistoryEntry } from '@/features/routines/types';
import type { RitualStamp } from '@/features/today/services/ritualDayService';
import type { LocalDate } from '@/utils/localDate';

// A Sunday. November 2026's Sundays are the 1st, 8th, 15th, 22nd and 29th; Saturdays are ISO 6.
const today = '2026-11-29';

const morning = (date: LocalDate): RitualStamp => ({ localDate: date, period: 'morning' });
const evening = (date: LocalDate): RitualStamp => ({ localDate: date, period: 'evening' });

// Morning stamps on the given days of November 2026.
const november = (...days: number[]) =>
  days.map((day) => morning(`2026-11-${String(day).padStart(2, '0')}`));

// Steps on every weekday since long before every test date, so a stampless past day is a miss.
const everyDay: WeekdayHistoryEntry[] = [
  { effectiveFrom: '2025-01-01', weekdays: [1, 2, 3, 4, 5, 6, 7] },
];
const noSaturdays: WeekdayHistoryEntry[] = [
  { effectiveFrom: '2025-01-01', weekdays: [1, 2, 3, 4, 5, 7] },
];
const noSundays: WeekdayHistoryEntry[] = [
  { effectiveFrom: '2025-01-01', weekdays: [1, 2, 3, 4, 5, 6] },
];

// Current and best only, for the cases that don't look at the dots.
function counts(
  stamps: readonly RitualStamp[],
  history: readonly WeekdayHistoryEntry[],
  on: LocalDate = today,
) {
  const { current, best } = calculateStreak(stamps, on, history);
  return { current, best };
}

describe('calculateStreak', () => {
  it('shows 0 and seven empty days without stamps', () => {
    const empty: StreakDay[] = [23, 24, 25, 26, 27, 28, 29].map((day) => ({
      date: `2026-11-${day}`,
      morningDone: false,
      eveningDone: false,
    }));
    expect(calculateStreak([], today, everyDay)).toEqual({ current: 0, best: 0, last7: empty });
    expect(calculateStreak([], today, [])).toEqual({ current: 0, best: 0, last7: empty });
  });

  it('counts from yesterday while today is unfinished, so the number holds in the morning', () => {
    const stamps = [morning('2026-11-26'), morning('2026-11-27'), evening('2026-11-28')];
    expect(counts(stamps, everyDay, '2026-11-28')).toEqual({ current: 3, best: 3 });
    // Today (29) has no stamp yet: neither counts nor breaks, so the run is still 28, 27, 26.
    expect(counts(stamps, everyDay)).toEqual({ current: 3, best: 3 });
  });

  it('counts today once it has a stamp', () => {
    expect(counts(november(29), everyDay)).toEqual({ current: 1, best: 1 });
    expect(counts(november(26, 27, 28, 29), everyDay)).toEqual({ current: 4, best: 4 });
  });

  it('counts a day with both rituals once', () => {
    const stamps = [morning('2026-11-28'), evening('2026-11-28'), morning('2026-11-29')];
    expect(counts(stamps, everyDay)).toEqual({ current: 2, best: 2 });

    const streak = calculateStreak([...stamps, evening('2026-11-29')], today, everyDay);
    expect([streak.current, streak.best]).toEqual([2, 2]);
    expect(streak.last7.slice(5)).toEqual([
      { date: '2026-11-28', morningDone: true, eveningDone: true },
      { date: '2026-11-29', morningDone: true, eveningDone: true },
    ]);
  });

  it('counts a repeated stamp once', () => {
    const stamps = [
      morning('2026-11-28'),
      morning('2026-11-28'),
      morning('2026-11-28'),
      evening('2026-11-29'),
      evening('2026-11-29'),
    ];
    expect(counts(stamps, everyDay)).toEqual({ current: 2, best: 2 });
  });

  it('counts alternating rituals as an unbroken run', () => {
    const stamps = [
      morning('2026-11-25'),
      evening('2026-11-26'),
      morning('2026-11-27'),
      evening('2026-11-28'),
      morning('2026-11-29'),
    ];
    const week: StreakDay[] = [
      { date: '2026-11-23', morningDone: false, eveningDone: false },
      { date: '2026-11-24', morningDone: false, eveningDone: false },
      { date: '2026-11-25', morningDone: true, eveningDone: false },
      { date: '2026-11-26', morningDone: false, eveningDone: true },
      { date: '2026-11-27', morningDone: true, eveningDone: false },
      { date: '2026-11-28', morningDone: false, eveningDone: true },
      { date: '2026-11-29', morningDone: true, eveningDone: false },
    ];
    expect(calculateStreak(stamps, today, everyDay)).toEqual({ current: 5, best: 5, last7: week });
  });

  it('counts evening-only days', () => {
    const streak = calculateStreak(
      [evening('2026-11-27'), evening('2026-11-28'), evening('2026-11-29')],
      today,
      everyDay,
    );
    expect([streak.current, streak.best]).toEqual([3, 3]);
    expect(streak.last7.map((day) => day.morningDone)).toEqual(Array(7).fill(false));
    expect(streak.last7.map((day) => day.eveningDone)).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      true,
    ]);
  });

  it('ends a run at a missed day and keeps the longer older run as best', () => {
    // Misses on 21 and 24: runs 16-20 (5), 22-23 (2) and 25-28 (4); today has no stamp yet.
    const stamps = november(16, 17, 18, 19, 20, 22, 23, 25, 26, 27, 28);
    expect(counts(stamps, everyDay)).toEqual({ current: 4, best: 5 });
  });

  it('drops to 0 after a missed yesterday and keeps best', () => {
    const stamps = november(20, 21, 22, 23, 24, 25, 26, 27);
    expect(counts(stamps, everyDay)).toEqual({ current: 0, best: 8 });
    // Today counts, but the missed 28 ends the run behind it.
    expect(counts([...stamps, morning(today)], everyDay)).toEqual({ current: 1, best: 8 });
  });

  it('keeps best at the length of tied runs', () => {
    // Runs 16-18 and 20-22 (3 each) and 24 (1); 28 is missed, so current is 0.
    expect(counts(november(16, 17, 18, 20, 21, 22, 24), everyDay)).toEqual({ current: 0, best: 3 });
    // An older run of 3 and the current run of 3 (27-29, 26 missed).
    expect(counts(november(20, 21, 22, 27, 28, 29), everyDay)).toEqual({ current: 3, best: 3 });
  });

  it('ignores stamps dated after today', () => {
    const later = [
      morning('2026-11-30'),
      morning('2026-12-01'),
      morning('2026-12-02'),
      morning('2026-12-03'),
      morning('2026-12-04'),
      morning('2026-12-05'),
    ];
    const streak = calculateStreak([...later, ...november(27, 28, 29)], today, everyDay);
    // The six later days would make a longer run than 27-29 if they counted.
    expect([streak.current, streak.best]).toEqual([3, 3]);
    expect(streak.last7.map((day) => day.date)).not.toContain('2026-11-30');
    expect(streak.last7[6]).toEqual({ date: today, morningDone: true, eveningDone: false });

    // Only later stamps: nothing on or before today, even with no history (every day a day off).
    expect(counts(later, [])).toEqual({ current: 0, best: 0 });
    expect(counts(later, everyDay)).toEqual({ current: 0, best: 0 });
  });

  it('treats an unfinished today the same whether it is due or a day off', () => {
    const stamps = november(26, 27, 28);
    expect(counts(stamps, everyDay)).toEqual({ current: 3, best: 3 });
    expect(counts(stamps, noSundays)).toEqual({ current: 3, best: 3 });
    // A stamp on today counts even when Sunday has no steps.
    expect(counts([...stamps, evening(today)], noSundays)).toEqual({ current: 4, best: 4 });
  });

  it('handles 600 days of stamps quickly', () => {
    const stamps: RitualStamp[] = [];
    for (let back = 0; back < 600; back += 1) {
      const day = new Date(Date.UTC(2026, 10, 29 - back));
      const month = String(day.getUTCMonth() + 1).padStart(2, '0');
      const date = `${day.getUTCFullYear()}-${month}-${String(day.getUTCDate()).padStart(2, '0')}`;
      stamps.push(morning(date), evening(date));
    }
    expect(stamps[stamps.length - 1].localDate).toBe('2025-04-09');

    const startedAt = Date.now();
    const streak = calculateStreak(stamps, today, everyDay);
    expect(Date.now() - startedAt).toBeLessThan(1000);
    expect([streak.current, streak.best]).toEqual([600, 600]);
    expect(streak.last7.every((day) => day.morningDone && day.eveningDone)).toBe(true);
  });
});

describe('calculateStreak days off', () => {
  it('skips a weekday that has no steps', () => {
    const stamps = november(16, 17, 18, 19, 20, 22, 23, 24, 25, 26, 27, 29);
    // Saturdays 21 and 28 are days off: 29, then 27-22, then 20-16.
    expect(counts(stamps, noSaturdays)).toEqual({ current: 12, best: 12 });
    // The same stamps with Saturday steps: 28 and 21 are misses.
    expect(counts(stamps, everyDay)).toEqual({ current: 1, best: 6 });
  });

  it('counts a stamp on a day off', () => {
    expect(counts(november(26, 27, 28), noSaturdays)).toEqual({ current: 3, best: 3 });
    // Without its stamp, Saturday 28 is skipped instead.
    expect(counts(november(26, 27), noSaturdays)).toEqual({ current: 2, best: 2 });
  });

  it('keeps the earlier days off when a weekday gets steps later', () => {
    // Saturdays empty, a Saturday step added on Friday 20 November.
    const history: WeekdayHistoryEntry[] = [
      { effectiveFrom: '2025-01-01', weekdays: [1, 2, 3, 4, 5, 7] },
      { effectiveFrom: '2026-11-20', weekdays: [1, 2, 3, 4, 5, 6, 7] },
    ];
    // Saturday 14 had no steps then, so it is skipped: 28-15 (14 days) and 13.
    const beforeChange = november(13, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28);
    expect(counts(beforeChange, history)).toEqual({ current: 15, best: 15 });
    // Saturday 21 starts with the new row's Saturday step, so it is a miss: 28-22 only.
    expect(counts(november(20, 22, 23, 24, 25, 26, 27, 28), history)).toEqual({
      current: 7,
      best: 7,
    });
  });

  it('keeps the earlier misses when a weekday loses its steps later', () => {
    // Saturday steps removed on Wednesday 25 November.
    const history: WeekdayHistoryEntry[] = [
      { effectiveFrom: '2025-01-01', weekdays: [1, 2, 3, 4, 5, 6, 7] },
      { effectiveFrom: '2026-11-25', weekdays: [1, 2, 3, 4, 5, 7] },
    ];
    // 28 is a day off and 21 still a miss, so 27-22 (else 0 if 28 missed, 7 if 21 were off).
    expect(counts(november(20, 22, 23, 24, 25, 26, 27), history)).toEqual({ current: 6, best: 6 });
  });

  it('judges each day by the row in force then when a weekday is emptied and refilled', () => {
    // Saturday steps removed on Tuesday 10 November and added back on Wednesday 18 November.
    const history: WeekdayHistoryEntry[] = [
      { effectiveFrom: '2025-01-01', weekdays: [1, 2, 3, 4, 5, 6, 7] },
      { effectiveFrom: '2026-11-10', weekdays: [1, 2, 3, 4, 5, 7] },
      { effectiveFrom: '2026-11-18', weekdays: [1, 2, 3, 4, 5, 6, 7] },
    ];
    const stamps = [
      ...november(6, 8, 9, 10, 11, 12, 13),
      ...november(15, 16, 17, 18, 19, 20),
      ...november(22, 23, 24, 25, 26, 27, 28),
    ];
    // Saturday 7 and 21 are misses and 14 a day off: current 28-22, best 20-15 and 13-8.
    expect(counts(stamps, history)).toEqual({ current: 7, best: 12 });
  });

  it('skips the change day when its weekday was empty before the change', () => {
    // A Saturday step added on Saturday 21 November.
    const history: WeekdayHistoryEntry[] = [
      { effectiveFrom: '2025-01-01', weekdays: [1, 2, 3, 4, 5, 7] },
      { effectiveFrom: '2026-11-21', weekdays: [1, 2, 3, 4, 5, 6, 7] },
    ];
    const stamps = november(13, 15, 16, 17, 18, 19, 20, 22, 23, 24, 25, 26, 27, 29);
    // 14 and 21 are days off, 28 a miss: current 29 alone, best 13 + 20-15 + 27-22 = 13.
    expect(counts(stamps, history)).toEqual({ current: 1, best: 13 });
  });

  it('skips the change day when its weekday was empty after the change', () => {
    // Saturday's last step removed on Saturday 21 November.
    const history: WeekdayHistoryEntry[] = [
      { effectiveFrom: '2025-01-01', weekdays: [1, 2, 3, 4, 5, 6, 7] },
      { effectiveFrom: '2026-11-21', weekdays: [1, 2, 3, 4, 5, 7] },
    ];
    const stamps = november(13, 15, 16, 17, 18, 19, 20, 22, 23, 24, 25, 26, 27, 29);
    // 28 and 21 are days off, 14 a miss: 29, 27-22 and 20-15.
    expect(counts(stamps, history)).toEqual({ current: 13, best: 13 });
  });

  it('still counts a change day as a miss when its weekday kept its steps', () => {
    // Friday steps removed on Saturday 21 November; Saturday has steps before and after.
    const history: WeekdayHistoryEntry[] = [
      { effectiveFrom: '2025-01-01', weekdays: [1, 2, 3, 4, 5, 6, 7] },
      { effectiveFrom: '2026-11-21', weekdays: [1, 2, 3, 4, 6, 7] },
    ];
    expect(counts(november(20, 22, 23, 24, 25, 26, 27, 28), history)).toEqual({
      current: 7,
      best: 7,
    });
  });

  it("treats the first entry's own date and every day before it as days off", () => {
    const history: WeekdayHistoryEntry[] = [
      { effectiveFrom: '2026-11-21', weekdays: [1, 2, 3, 4, 5, 6, 7] },
    ];
    // 21 has no earlier row to start from: 28-22, then 20.
    expect(counts(november(20, 22, 23, 24, 25, 26, 27, 28), history)).toEqual({
      current: 8,
      best: 8,
    });
    // 11-21 are all days off: 28-22, then 10.
    expect(counts(november(10, 22, 23, 24, 25, 26, 27, 28), history)).toEqual({
      current: 8,
      best: 8,
    });
    // Sunday 22 starts with the first row, so it is a miss: 28-23 only.
    expect(counts(november(20, 21, 23, 24, 25, 26, 27, 28), history)).toEqual({
      current: 6,
      best: 6,
    });
  });

  it('treats every stampless past day as a day off without any history', () => {
    expect(counts(november(1, 15, 28), [])).toEqual({ current: 3, best: 3 });
    expect(counts(november(1, 15, 29), [])).toEqual({ current: 3, best: 3 });
  });

  it('treats an empty weekday list as no steps from that day on', () => {
    // Every step removed on Tuesday 24 November.
    const history: WeekdayHistoryEntry[] = [
      { effectiveFrom: '2025-01-01', weekdays: [1, 2, 3, 4, 5, 6, 7] },
      { effectiveFrom: '2026-11-24', weekdays: [] },
    ];
    // 24-28 are days off, 21 a miss: current 23-22, best 20-16.
    expect(counts(november(16, 17, 18, 19, 20, 22, 23), history)).toEqual({
      current: 2,
      best: 5,
    });
  });

  it('reads the history and the stamps in any order', () => {
    const history: WeekdayHistoryEntry[] = [
      { effectiveFrom: '2026-11-21', weekdays: [1, 2, 3, 4, 5, 6, 7] },
      { effectiveFrom: '2025-01-01', weekdays: [1, 2, 3, 4, 5, 7] },
    ];
    const stamps = november(29, 13, 27, 15, 26, 16, 25, 17, 24, 18, 23, 19, 22, 20);
    // The same case as an empty weekday before the change, shuffled.
    expect(counts(stamps, history)).toEqual({ current: 1, best: 13 });
  });

  it('never lets an entry dated today or tomorrow change a past day', () => {
    // A change between 02:00 (03:00 in summer) and 04:59 Bulgarian time is dated a day ahead, so tomorrow's row is normal.
    const emptiedNow: WeekdayHistoryEntry[] = [
      ...everyDay,
      { effectiveFrom: '2026-11-29', weekdays: [] },
      { effectiveFrom: '2026-11-30', weekdays: [] },
    ];
    // 28 still had steps, so it is a miss.
    expect(counts(november(25, 26, 27), emptiedNow)).toEqual({ current: 0, best: 3 });

    const filledNow: WeekdayHistoryEntry[] = [
      { effectiveFrom: '2025-01-01', weekdays: [] },
      { effectiveFrom: '2026-11-29', weekdays: [1, 2, 3, 4, 5, 6, 7] },
      { effectiveFrom: '2026-11-30', weekdays: [1, 2, 3, 4, 5, 6, 7] },
    ];
    // 28 still had no steps, so it is a day off.
    expect(counts(november(25, 26, 27), filledNow)).toEqual({ current: 3, best: 3 });
  });
});

describe('calculateStreak across DST and leap days', () => {
  it('walks back across the end of summer time', () => {
    const stamps = [
      '2026-10-19',
      '2026-10-20',
      '2026-10-21',
      '2026-10-22',
      '2026-10-23',
      '2026-10-24',
      '2026-10-26',
    ].map(morning);
    const streak = calculateStreak(stamps, '2026-10-26', noSundays);
    // Sunday 25 (the DST change) is a day off: 26, then 24-19.
    expect([streak.current, streak.best]).toEqual([7, 7]);
    expect(streak.last7.map((day) => day.date)).toEqual([
      '2026-10-20',
      '2026-10-21',
      '2026-10-22',
      '2026-10-23',
      '2026-10-24',
      '2026-10-25',
      '2026-10-26',
    ]);
    expect(streak.last7[5]).toEqual({ date: '2026-10-25', morningDone: false, eveningDone: false });
  });

  it('walks back across the start of summer time', () => {
    const stamps = ['2026-03-25', '2026-03-27', '2026-03-28', '2026-03-29', '2026-03-30'].map(
      evening,
    );
    const streak = calculateStreak(stamps, '2026-03-30', everyDay);
    // 26 March is missed: 30-27.
    expect([streak.current, streak.best]).toEqual([4, 4]);
    expect(streak.last7.map((day) => day.date)).toEqual([
      '2026-03-24',
      '2026-03-25',
      '2026-03-26',
      '2026-03-27',
      '2026-03-28',
      '2026-03-29',
      '2026-03-30',
    ]);
  });

  it('walks back across the 2027 end of summer time and a month end', () => {
    const stamps = ['2027-10-29', '2027-10-30', '2027-10-31', '2027-11-01'].map(morning);
    const streak = calculateStreak(stamps, '2027-11-01', everyDay);
    expect([streak.current, streak.best]).toEqual([4, 4]);
    expect(streak.last7[0].date).toBe('2027-10-26');
  });

  it('walks back across a leap day', () => {
    const around = ['2028-02-26', '2028-02-27', '2028-02-28', '2028-03-01'].map(morning);
    // 29 February is missed: today alone, best 26-28.
    expect(counts(around, everyDay, '2028-03-01')).toEqual({ current: 1, best: 3 });

    const streak = calculateStreak([...around, morning('2028-02-29')], '2028-03-01', everyDay);
    expect([streak.current, streak.best]).toEqual([5, 5]);
    expect(streak.last7.map((day) => day.date)).toEqual([
      '2028-02-24',
      '2028-02-25',
      '2028-02-26',
      '2028-02-27',
      '2028-02-28',
      '2028-02-29',
      '2028-03-01',
    ]);
  });

  it('walks back across the end of a February without a leap day', () => {
    const stamps = ['2027-02-27', '2027-02-28', '2027-03-01'].map(morning);
    const streak = calculateStreak(stamps, '2027-03-01', everyDay);
    expect([streak.current, streak.best]).toEqual([3, 3]);
    expect(streak.last7.map((day) => day.date)).toEqual([
      '2027-02-23',
      '2027-02-24',
      '2027-02-25',
      '2027-02-26',
      '2027-02-27',
      '2027-02-28',
      '2027-03-01',
    ]);
  });
});

describe('calculateStreak last 7 days', () => {
  it('lists six days ago to today, oldest first, and still counts older days in the run', () => {
    const stamps = [
      morning('2026-11-22'),
      evening('2026-11-23'),
      morning('2026-11-24'),
      evening('2026-11-24'),
      morning('2026-11-25'),
      morning('2026-11-26'),
      morning('2026-11-27'),
      morning('2026-11-28'),
      evening('2026-11-29'),
    ];
    const week: StreakDay[] = [
      { date: '2026-11-23', morningDone: false, eveningDone: true },
      { date: '2026-11-24', morningDone: true, eveningDone: true },
      { date: '2026-11-25', morningDone: true, eveningDone: false },
      { date: '2026-11-26', morningDone: true, eveningDone: false },
      { date: '2026-11-27', morningDone: true, eveningDone: false },
      { date: '2026-11-28', morningDone: true, eveningDone: false },
      { date: '2026-11-29', morningDone: false, eveningDone: true },
    ];
    // 22 (seven days ago) is outside the dots but still part of the 8-day run.
    expect(calculateStreak(stamps, today, everyDay)).toEqual({ current: 8, best: 8, last7: week });
  });
});

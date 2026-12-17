import { bg } from '@/i18n/bg';
import { en } from '@/i18n/en';
import {
  addDays,
  addMonths,
  daysBetween,
  formatDayMonth,
  formatLocalDate,
  formatMonthYear,
  formatWeekdayDayMonth,
  isValidLocalDate,
  isoWeekday,
  parseLocalDate,
  toLocalDate,
  todayLocalDate,
} from '@/utils/localDate';

describe('the pinned test time zone', () => {
  it('runs every test in Europe/Sofia', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/Sofia');
  });

  it("follows Sofia's winter and summer offsets", () => {
    expect(new Date(2026, 0, 10).getTimezoneOffset()).toBe(-120);
    expect(new Date(2026, 6, 10).getTimezoneOffset()).toBe(-180);
  });
});

describe('toLocalDate', () => {
  it('uses the local calendar day, not the UTC one', () => {
    expect(toLocalDate(new Date(2026, 10, 3, 0, 30))).toBe('2026-11-03');
    expect(toLocalDate(new Date(2026, 10, 3, 23, 59))).toBe('2026-11-03');
  });

  it('reads an instant on the Sofia calendar, which starts the day two or three hours before UTC', () => {
    expect(toLocalDate(new Date('2026-11-02T21:59:59Z'))).toBe('2026-11-02');
    expect(toLocalDate(new Date('2026-11-02T22:00:00Z'))).toBe('2026-11-03');
    expect(toLocalDate(new Date('2026-07-10T20:59:59Z'))).toBe('2026-07-10');
    expect(toLocalDate(new Date('2026-07-10T21:00:00Z'))).toBe('2026-07-11');
  });

  it('pads months and days', () => {
    expect(toLocalDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('rolls over at local midnight', () => {
    expect(toLocalDate(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31');
    expect(toLocalDate(new Date(2027, 0, 1, 0, 0, 0))).toBe('2027-01-01');
  });
});

describe('todayLocalDate', () => {
  it('formats the given moment as a local date', () => {
    expect(todayLocalDate(new Date(2026, 1, 28, 12))).toBe('2026-02-28');
  });
});

describe('isValidLocalDate', () => {
  it('accepts real calendar days', () => {
    expect(isValidLocalDate('2026-11-10')).toBe(true);
    expect(isValidLocalDate('2028-02-29')).toBe(true);
  });

  it('rejects impossible days and other formats', () => {
    expect(isValidLocalDate('2026-02-29')).toBe(false);
    expect(isValidLocalDate('2026-13-01')).toBe(false);
    expect(isValidLocalDate('2026-11-1')).toBe(false);
    expect(isValidLocalDate('2026-11-10T00:00:00Z')).toBe(false);
    expect(isValidLocalDate('')).toBe(false);
  });
});

describe('parseLocalDate', () => {
  it('returns local midnight of that day', () => {
    const date = parseLocalDate('2026-11-03');
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([
      2026, 10, 3, 0,
    ]);
  });

  it('returns local midnight around the 2026 DST Sundays, so those days last 23 and 25 hours', () => {
    expect(parseLocalDate('2026-03-29').toISOString()).toBe('2026-03-28T22:00:00.000Z');
    expect(parseLocalDate('2026-03-30').toISOString()).toBe('2026-03-29T21:00:00.000Z');
    expect(parseLocalDate('2026-10-25').toISOString()).toBe('2026-10-24T21:00:00.000Z');
    expect(parseLocalDate('2026-10-26').toISOString()).toBe('2026-10-25T22:00:00.000Z');
  });

  it('round-trips through toLocalDate', () => {
    expect(toLocalDate(parseLocalDate('2000-01-01'))).toBe('2000-01-01');
  });

  it('throws on an invalid value', () => {
    expect(() => parseLocalDate('2026-02-30')).toThrow();
  });
});

describe('formatLocalDate', () => {
  it('prints day, short month and year', () => {
    expect(formatLocalDate('2026-11-03', en)).toBe('3 Nov 2026');
    expect(formatLocalDate('2026-09-02', en)).toBe('2 Sep 2026');
    expect(formatLocalDate('2027-01-31', en)).toBe('31 Jan 2027');
  });
});

describe('formatDayMonth', () => {
  it('prints day and short month', () => {
    expect(formatDayMonth('2026-10-12', en)).toBe('12 Oct');
    expect(formatDayMonth('2027-01-01', en)).toBe('1 Jan');
  });
});

describe('formatMonthYear', () => {
  it('prints short month and year', () => {
    expect(formatMonthYear('2026-11-30', en)).toBe('Nov 2026');
    expect(formatMonthYear('2027-01-01', en)).toBe('Jan 2027');
  });
});

describe('formatWeekdayDayMonth', () => {
  it('prints the weekday, day and full month', () => {
    expect(formatWeekdayDayMonth('2026-11-03', en)).toBe('Tuesday · 3 November');
    expect(formatWeekdayDayMonth('2026-11-15', en)).toBe('Sunday · 15 November');
    expect(formatWeekdayDayMonth('2027-01-04', en)).toBe('Monday · 4 January');
  });
});

describe('the dates in Bulgarian', () => {
  it('keeps months and weekdays lowercase and puts г. after a year', () => {
    expect(formatLocalDate('2026-11-03', bg)).toBe('3\u00A0ноем. 2026\u00A0г.');
    expect(formatDayMonth('2026-10-12', bg)).toBe('12\u00A0октомври');
    expect(formatMonthYear('2026-12-01', bg)).toBe('декември 2026\u00A0г.');
    expect(formatWeekdayDayMonth('2026-11-04', bg)).toBe('сряда · 4\u00A0ноември');
  });
});

describe('daysBetween', () => {
  it('counts whole calendar days, negative when going back', () => {
    expect(daysBetween('2026-11-11', '2026-11-25')).toBe(14);
    expect(daysBetween('2026-11-25', '2026-11-11')).toBe(-14);
    expect(daysBetween('2026-11-11', '2026-11-11')).toBe(0);
  });

  it('is not skewed by DST changes', () => {
    expect(daysBetween('2026-03-29', '2026-03-30')).toBe(1);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
    expect(daysBetween('2026-01-10', '2026-07-10')).toBe(181);
  });

  it('crosses year ends and leap days', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
  });
});

describe('isoWeekday', () => {
  it('numbers Monday 1 through Sunday 7', () => {
    expect(isoWeekday('2026-11-16')).toBe(1);
    expect(isoWeekday('2026-11-17')).toBe(2);
    expect(isoWeekday('2026-11-21')).toBe(6);
    expect(isoWeekday('2026-11-22')).toBe(7);
  });

  it('is right across a DST change and a leap day', () => {
    expect(isoWeekday('2026-10-25')).toBe(7);
    expect(isoWeekday('2026-10-26')).toBe(1);
    expect(isoWeekday('2028-02-29')).toBe(2);
  });
});

describe('addMonths', () => {
  it('keeps the day of the month when it exists', () => {
    expect(addMonths('2026-09-02', 6)).toBe('2027-03-02');
    expect(addMonths('2026-11-10', 3)).toBe('2027-02-10');
    expect(addMonths('2026-11-10', 24)).toBe('2028-11-10');
  });

  it('clamps to the last day of a shorter month', () => {
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonths('2026-08-30', 6)).toBe('2027-02-28');
    expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
    expect(addMonths('2026-08-31', 3)).toBe('2026-11-30');
    expect(addMonths('2026-12-31', 6)).toBe('2027-06-30');
    expect(addMonths('2026-01-31', 3)).toBe('2026-04-30');
  });

  it('handles leap years', () => {
    expect(addMonths('2027-11-30', 3)).toBe('2028-02-29');
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
    expect(addMonths('2028-02-29', 24)).toBe('2030-02-28');
    expect(addMonths('2028-02-29', 6)).toBe('2028-08-29');
  });

  it('throws on an invalid date', () => {
    expect(() => addMonths('2026-02-30', 3)).toThrow();
  });
});

describe('addDays', () => {
  it('crosses month and year ends', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2026-11-29', 365)).toBe('2027-11-29');
  });

  it('handles leap days', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2028-01-01', 366)).toBe('2029-01-01');
  });

  it('goes back with negative days and stays put with zero', () => {
    expect(addDays('2026-11-29', -6)).toBe('2026-11-23');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-11-29', -599)).toBe('2025-04-09');
    expect(addDays('2026-11-29', 0)).toBe('2026-11-29');
  });

  it('is not skewed by the 2026 DST Sundays', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-03-30', -1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', -1)).toBe('2026-03-28');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 1)).toBe('2026-10-25');
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
    expect(addDays('2026-10-26', -1)).toBe('2026-10-25');
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24');
    expect(addDays('2026-10-26', -2)).toBe('2026-10-24');
    expect(addDays('2026-01-10', 181)).toBe('2026-07-10');
  });

  it('is not skewed by the 2027 DST Sundays', () => {
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28');
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29');
    expect(addDays('2027-03-29', -2)).toBe('2027-03-27');
    expect(addDays('2027-10-30', 1)).toBe('2027-10-31');
    expect(addDays('2027-10-31', 1)).toBe('2027-11-01');
    expect(addDays('2027-11-01', -1)).toBe('2027-10-31');
    expect(addDays('2027-10-31', -1)).toBe('2027-10-30');
  });

  it('agrees with daysBetween on every day across two years', () => {
    for (let days = -400; days <= 400; days += 1) {
      expect(daysBetween('2026-11-29', addDays('2026-11-29', days))).toBe(days);
    }
  });

  it('throws on an invalid date', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow('Invalid local date');
    expect(() => addDays('2026-11-1', 1)).toThrow('Invalid local date');
  });
});

import {
  planReminders,
  reminderTime,
  timeLabel,
  type ReminderSettings,
} from '@/features/reminders/utils/planReminders';
import { bg } from '@/i18n/bg';
import { en } from '@/i18n/en';

const allOff: ReminderSettings = {
  morningReminderEnabled: false,
  morningReminderTime: '08:00:00',
  eveningReminderEnabled: false,
  eveningReminderTime: '21:30:00',
  expiryAlertsEnabled: false,
  expiryLeadDays: 14,
};

const serum = {
  id: 'serum',
  name: 'C-Bright Serum',
  status: 'owned' as const,
  openedOn: '2026-06-08',
  paoMonths: 6,
};

// 24 Nov 2026, 07:00 on the phone's clock.
const now = new Date(2026, 10, 24, 7, 0);

describe('reminderTime', () => {
  it('reads the hour and minute of a database time', () => {
    expect(reminderTime('08:00:00')).toEqual({ hour: 8, minute: 0 });
    expect(reminderTime('21:30:00')).toEqual({ hour: 21, minute: 30 });
  });
});

describe('timeLabel', () => {
  it('shows a database time as drawn, with no leading zero on the hour', () => {
    expect(timeLabel('07:00:00')).toBe('7:00');
    expect(timeLabel('08:30:00')).toBe('8:30');
    expect(timeLabel('21:30:00')).toBe('21:30');
  });
});

describe('planReminders', () => {
  it('plans nothing while every nudge is off', () => {
    expect(planReminders(allOff, [serum], now, en)).toEqual([]);
  });

  it('plans the ritual reminders daily at their times', () => {
    const plan = planReminders(
      { ...allOff, morningReminderEnabled: true, eveningReminderEnabled: true },
      [],
      now,
      en,
    );
    expect(plan.map((reminder) => [reminder.id, reminder.trigger])).toEqual([
      ['dewy-morning', { kind: 'daily', hour: 8, minute: 0 }],
      ['dewy-evening', { kind: 'daily', hour: 21, minute: 30 }],
    ]);
    expect(plan[0].content).toEqual({
      title: 'Morning ritual',
      body: 'Your morning steps are ready when you are.',
      data: { period: 'morning' },
    });
    expect(plan[1].content.data).toEqual({ period: 'evening' });
  });

  it('warns the lead before expiry, next to the morning reminder while it is on', () => {
    const plan = planReminders(
      { ...allOff, morningReminderEnabled: true, expiryAlertsEnabled: true },
      [serum],
      now,
      en,
    );
    // Opened 8 Jun with 6 months: expires 8 Dec, so two weeks before is 24 Nov.
    const date = new Date(2026, 10, 24, 8, 0);
    expect(plan[1]).toEqual({
      id: `dewy-expiry-serum-${date.getTime()}`,
      content: {
        title: 'C-Bright Serum expires in 2 weeks',
        body: 'Best used by 8 Dec.',
        data: { productId: 'serum' },
      },
      trigger: { kind: 'once', date },
    });
  });

  it('gives a warning an edit moved into the past hour a new id, so the old one is not kept', () => {
    const settings = { ...allOff, expiryAlertsEnabled: true };
    const halfPastNine = new Date(2026, 10, 24, 9, 30);
    const before = planReminders(
      settings,
      [{ ...serum, openedOn: '2026-06-09' }],
      halfPastNine,
      en,
    );
    const after = planReminders(settings, [serum], halfPastNine, en);
    expect(before[0].id).toBe(`dewy-expiry-serum-${new Date(2026, 10, 25, 9, 0).getTime()}`);
    expect(after[0].id).toBe(`dewy-expiry-serum-${new Date(2026, 10, 24, 9, 0).getTime()}`);
  });

  it('warns at 9:00 while the morning reminder is off', () => {
    const plan = planReminders({ ...allOff, expiryAlertsEnabled: true }, [serum], now, en);
    expect(plan[0].trigger).toEqual({ kind: 'once', date: new Date(2026, 10, 24, 9, 0) });
  });

  it('keeps a passed warning for the hour Android may still deliver it, then drops it', () => {
    const settings = { ...allOff, expiryAlertsEnabled: true };
    const due = { kind: 'once', date: new Date(2026, 10, 24, 9, 0) };
    expect(planReminders(settings, [serum], new Date(2026, 10, 24, 9, 0), en)[0].trigger).toEqual(
      due,
    );
    const lastMoment = new Date(2026, 10, 24, 9, 59, 59, 999);
    expect(planReminders(settings, [serum], lastMoment, en)[0].trigger).toEqual(due);
    expect(planReminders(settings, [serum], new Date(2026, 10, 24, 10, 0), en)).toEqual([]);
  });

  it('names each lead and counts calendar days back from a clamped month end', () => {
    const product = { ...serum, openedOn: '2026-08-31' };
    // 31 Aug plus 6 months is 28 Feb 2027.
    const month = planReminders(
      { ...allOff, expiryAlertsEnabled: true, expiryLeadDays: 30 },
      [product],
      now,
      en,
    );
    expect(month[0].content.title).toBe('C-Bright Serum expires in 1 month');
    expect(month[0].trigger).toEqual({ kind: 'once', date: new Date(2027, 0, 29, 9, 0) });
    const days = planReminders(
      { ...allOff, expiryAlertsEnabled: true, expiryLeadDays: 3 },
      [product],
      now,
      en,
    );
    expect(days[0].content.title).toBe('C-Bright Serum expires in 3 days');
    expect(days[0].trigger).toEqual({ kind: 'once', date: new Date(2027, 1, 25, 9, 0) });
    const week = planReminders(
      { ...allOff, expiryAlertsEnabled: true, expiryLeadDays: 7 },
      [product],
      now,
      en,
    );
    expect(week[0].content.title).toBe('C-Bright Serum expires in 1 week');
    expect(week[0].content.body).toBe('Best used by 28 Feb.');
  });

  it('keeps the morning time for a warning on the Sunday the clocks go forward', () => {
    const settings = {
      ...allOff,
      morningReminderEnabled: true,
      morningReminderTime: '07:00:00',
      expiryAlertsEnabled: true,
    };
    const winter = new Date(2026, 0, 10, 12, 0);
    // Expires 12 Apr 2026, so two weeks before is 29 Mar, the first EEST morning.
    const sunday = planReminders(settings, [{ ...serum, openedOn: '2025-10-12' }], winter, en)[1];
    const date = new Date('2026-03-29T04:00:00.000Z');
    expect(sunday.trigger).toEqual({ kind: 'once', date });
    expect([date.getDate(), date.getHours(), date.getMinutes()]).toEqual([29, 7, 0]);
    expect(sunday.id).toBe(`dewy-expiry-serum-${date.getTime()}`);
    expect(sunday.content.body).toBe('Best used by 12 Apr.');
    // The day before is still EET, so its 07:00 is an hour later in UTC.
    const saturday = planReminders(settings, [{ ...serum, openedOn: '2025-10-11' }], winter, en)[1];
    expect(saturday.trigger).toEqual({ kind: 'once', date: new Date('2026-03-28T05:00:00.000Z') });
  });

  it('keeps the morning time for a warning on the Sunday the clocks go back', () => {
    const settings = {
      ...allOff,
      morningReminderEnabled: true,
      morningReminderTime: '07:00:00',
      expiryAlertsEnabled: true,
    };
    // Expires 8 Nov 2026, so two weeks before is 25 Oct, the first EET morning.
    const product = { ...serum, openedOn: '2025-11-08', paoMonths: 12 };
    const plan = planReminders(settings, [product], new Date(2026, 0, 10, 12, 0), en);
    const date = new Date('2026-10-25T05:00:00.000Z');
    expect(plan[1].trigger).toEqual({ kind: 'once', date });
    expect([date.getDate(), date.getHours(), date.getMinutes()]).toEqual([25, 7, 0]);
    expect(plan[1].content.body).toBe('Best used by 8 Nov.');
  });

  it('writes the reminders in Bulgarian', () => {
    const plan = planReminders(
      { ...allOff, eveningReminderEnabled: true, expiryAlertsEnabled: true, expiryLeadDays: 7 },
      [serum],
      now,
      bg,
    );
    expect(plan.map((reminder) => reminder.content.title)).toEqual([
      'Вечерен ритуал',
      '„C-Bright Serum“ изтича след 1\u00A0седмица',
    ]);
    expect(plan[1].content.body).toBe('Използвай до 8\u00A0декември.');
  });

  it('leaves out wishlist and unopened products', () => {
    const products = [
      { ...serum, id: 'wish', status: 'wishlist' as const, openedOn: null, paoMonths: null },
      { ...serum, id: 'closed', openedOn: null },
    ];
    expect(planReminders({ ...allOff, expiryAlertsEnabled: true }, products, now, en)).toEqual([]);
  });
});

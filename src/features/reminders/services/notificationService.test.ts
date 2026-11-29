import {
  applyReminderPlan,
  clearReminders,
} from '@/features/reminders/services/notificationService';
import type { PlannedReminder } from '@/features/reminders/utils/planReminders';

type Delivery = 'own' | 'in order';

const mockNative = {
  delivery: 'own' as Delivery,
  store: new Map<string, unknown>(),
  log: [] as string[],
  gates: new Map<string, Promise<void>>(),
  failures: new Set<string>(),
  line: Promise.resolve(),
};

// 'own': each call finishes by itself; 'in order': Android's broadcasts, one at a time.
function mockCall<T>(key: string, work: () => T, inLine = true) {
  const run = async () => {
    const gate = mockNative.gates.get(key);
    if (gate) {
      mockNative.gates.delete(key);
      await gate;
    }
    return work();
  };
  if (mockNative.delivery === 'own' || !inLine) {
    return run();
  }
  const queued = mockNative.line.then(run);
  mockNative.line = queued.then(
    () => undefined,
    () => undefined,
  );
  return queued;
}

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { DAILY: 'daily', DATE: 'date' },
  setNotificationChannelAsync: () =>
    mockCall('channel', () => mockNative.log.push('channel'), false),
  getAllScheduledNotificationsAsync: () =>
    mockCall('getAll', () => [...mockNative.store.keys()].map((identifier) => ({ identifier }))),
  cancelScheduledNotificationAsync: (identifier: string) =>
    mockCall('cancel', () => {
      mockNative.log.push(`cancel ${identifier}`);
      mockNative.store.delete(identifier);
    }),
  cancelAllScheduledNotificationsAsync: () =>
    mockCall('cancelAll', () => {
      mockNative.log.push('cancelAll');
      mockNative.store.clear();
    }),
  dismissAllNotificationsAsync: () =>
    mockCall('dismissAll', () => mockNative.log.push('dismissAll')),
  clearLastNotificationResponse: () => mockNative.log.push('clearLastResponse'),
  scheduleNotificationAsync: (request: { identifier: string }) =>
    mockCall(request.identifier, () => {
      if (mockNative.failures.delete(request.identifier)) {
        throw new Error('native failure');
      }
      mockNative.log.push(`schedule ${request.identifier}`);
      mockNative.store.set(request.identifier, request);
      return request.identifier;
    }),
}));

// The first native call for this key waits until the returned release is called.
function hold(key: string) {
  let release = () => {};
  mockNative.gates.set(
    key,
    new Promise<void>((resolve) => {
      release = resolve;
    }),
  );
  return () => release();
}

async function settle() {
  for (let i = 0; i < 20; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

function daily(id: string): PlannedReminder {
  return {
    id,
    content: { title: id, body: id, data: { period: 'morning' } },
    trigger: { kind: 'daily', hour: 8, minute: 0 },
  };
}

function once(id: string, date: Date): PlannedReminder {
  return {
    id,
    content: { title: id, body: id, data: { productId: id } },
    trigger: { kind: 'once', date },
  };
}

const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000);

const plan = (...ids: string[]) => ids.map(daily);
const scheduled = () => [...mockNative.store.keys()].sort();
const scheduleCalls = (id: string) =>
  mockNative.log.filter((entry) => entry === `schedule ${id}`).length;

describe.each<Delivery>(['own', 'in order'])(
  'notificationService (native calls: %s)',
  (delivery) => {
    const pending: Promise<unknown>[] = [];

    // Every swap and clear is settled before the next case, so the shared queue starts empty.
    function track(change: Promise<void>) {
      const quiet = change.catch(() => undefined);
      pending.push(quiet);
      return quiet;
    }

    beforeEach(() => {
      mockNative.delivery = delivery;
      mockNative.store.clear();
      mockNative.log.length = 0;
      mockNative.gates.clear();
      mockNative.failures.clear();
    });

    afterEach(async () => {
      jest.restoreAllMocks();
      await Promise.all(pending.splice(0));
    });

    it('schedules the plan as daily and dated nudges on the reminders channel', async () => {
      const date = minutesFromNow(1);
      const expiry = once('dewy-expiry-p1', date);
      await applyReminderPlan([daily('dewy-morning'), expiry]);
      expect(mockNative.store.get('dewy-morning')).toEqual({
        identifier: 'dewy-morning',
        content: daily('dewy-morning').content,
        trigger: { type: 'daily', hour: 8, minute: 0, channelId: 'reminders' },
      });
      expect(mockNative.store.get('dewy-expiry-p1')).toEqual({
        identifier: 'dewy-expiry-p1',
        content: expiry.content,
        trigger: { type: 'date', date, channelId: 'reminders' },
      });
    });

    it('gives the next account only its own nudges when a swap stalls across a logout', async () => {
      const release = hold('a2');
      track(applyReminderPlan(plan('a1', 'a2', 'a3')));
      await settle();
      track(clearReminders());
      await settle();
      track(applyReminderPlan(plan('b1', 'b2')));
      await settle();
      release();
      await Promise.all(pending);
      expect(scheduled()).toEqual(['b1', 'b2']);
    });

    it('also when the old account had a second swap queued', async () => {
      const release = hold('a2');
      track(applyReminderPlan(plan('a1', 'a2', 'a3')));
      await settle();
      track(applyReminderPlan(plan('a1', 'a2', 'a3', 'a4')));
      track(clearReminders());
      await settle();
      track(applyReminderPlan(plan('b1', 'b2')));
      await settle();
      release();
      await Promise.all(pending);
      expect(scheduled()).toEqual(['b1', 'b2']);
      expect(scheduleCalls('a4')).toBe(0);
    });

    it('runs a logout cancel and dismiss after the swap it interrupted, and leaves nothing', async () => {
      const release = hold('a2');
      track(applyReminderPlan(plan('a1', 'a2', 'a3')));
      await settle();
      track(clearReminders());
      await settle();
      const dismissedEarly = mockNative.log.includes('dismissAll');
      release();
      await Promise.all(pending);
      expect(dismissedEarly).toBe(false);
      expect(scheduled()).toEqual([]);
      expect(scheduleCalls('a3')).toBe(0);
      const log = mockNative.log;
      expect(log.indexOf('schedule a2')).toBeLessThan(log.lastIndexOf('cancelAll'));
      expect(log.slice(-2)).toEqual(['dismissAll', 'clearLastResponse']);
    });

    it('makes no cancel or schedule call for an account that left while its swap waited on the channel', async () => {
      const release = hold('channel');
      track(applyReminderPlan(plan('a1')));
      await settle();
      track(clearReminders());
      track(applyReminderPlan(plan('b1')));
      release();
      await Promise.all(pending);
      expect(mockNative.log.filter((entry) => entry !== 'channel')).toEqual([
        'cancelAll',
        'dismissAll',
        'clearLastResponse',
        'cancelAll',
        'schedule b1',
      ]);
    });

    it('keeps the newer plan when the tabs remount during a stalled swap', async () => {
      const release = hold('x2');
      track(applyReminderPlan(plan('x1', 'x2', 'x3', 'gone')));
      await settle();
      track(applyReminderPlan(plan('x1', 'x2', 'x3')));
      await settle();
      release();
      await Promise.all(pending);
      expect(scheduled()).toEqual(['x1', 'x2', 'x3']);
    });

    it('ends on the last plan after rapid edits', async () => {
      track(applyReminderPlan(plan('m', 'e')));
      track(applyReminderPlan(plan('m')));
      track(applyReminderPlan(plan('e', 'p1')));
      await Promise.all(pending);
      expect(scheduled()).toEqual(['e', 'p1']);
    });

    it('rejects a swap whose schedule fails, and runs the next one', async () => {
      mockNative.failures.add('k2');
      await expect(applyReminderPlan(plan('k1', 'k2'))).rejects.toThrow('native failure');
      await applyReminderPlan(plan('k1', 'k2', 'k3'));
      expect(scheduled()).toEqual(['k1', 'k2', 'k3']);
    });

    it('skips a swap queued just before a logout', async () => {
      track(applyReminderPlan(plan('b1')));
      track(clearReminders());
      await Promise.all(pending);
      expect(scheduled()).toEqual([]);
      expect(scheduleCalls('b1')).toBe(0);
    });

    it('leaves a planned Expiring soon nudge whose time has passed for Android to deliver', async () => {
      const at = minutesFromNow(1);
      await applyReminderPlan([
        daily('dewy-morning'),
        once('dewy-expiry-late', at),
        once('dewy-expiry-gone', at),
      ]);
      jest.spyOn(Date, 'now').mockReturnValue(at.getTime() + 60_000);
      await applyReminderPlan([daily('dewy-morning'), once('dewy-expiry-late', at)]);
      expect(scheduled()).toEqual(['dewy-expiry-late', 'dewy-morning']);
      expect(scheduleCalls('dewy-expiry-late')).toBe(1);
      expect(mockNative.log).toContain('cancel dewy-expiry-gone');
      expect(mockNative.log).not.toContain('cancel dewy-expiry-late');
    });

    it('cancels a stored Expiring soon nudge whose moment an edit moved into the past, and never schedules the passed one', async () => {
      const later = minutesFromNow(60);
      const earlier = minutesFromNow(-30);
      const laterId = `dewy-expiry-p1-${later.getTime()}`;
      const earlierId = `dewy-expiry-p1-${earlier.getTime()}`;
      await applyReminderPlan([daily('dewy-morning'), once(laterId, later)]);
      await applyReminderPlan([daily('dewy-morning'), once(earlierId, earlier)]);
      expect(scheduled()).toEqual(['dewy-morning']);
      expect(scheduleCalls(earlierId)).toBe(0);
    });

    it('never schedules a passed Expiring soon nudge anew', async () => {
      await applyReminderPlan([once('dewy-expiry-late', minutesFromNow(-1))]);
      expect(scheduled()).toEqual([]);
      expect(scheduleCalls('dewy-expiry-late')).toBe(0);
    });

    it('drops an Expiring soon nudge the plan no longer has, and a logout clears a passed one it still lists', async () => {
      await applyReminderPlan([daily('dewy-morning'), once('dewy-expiry-a', minutesFromNow(1))]);
      await applyReminderPlan([daily('dewy-morning')]);
      expect(scheduled()).toEqual(['dewy-morning']);
      const at = minutesFromNow(1);
      await applyReminderPlan([once('dewy-expiry-b', at)]);
      jest.spyOn(Date, 'now').mockReturnValue(at.getTime() + 60_000);
      await applyReminderPlan([once('dewy-expiry-b', at)]);
      expect(scheduled()).toEqual(['dewy-expiry-b']);
      await clearReminders();
      expect(scheduled()).toEqual([]);
    });
  },
);

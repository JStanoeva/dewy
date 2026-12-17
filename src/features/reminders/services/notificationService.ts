import * as Notifications from 'expo-notifications';
// Named, because ESLint's import plugin can't see this enum through the namespace.
import { AndroidImportance } from 'expo-notifications';
import { z } from 'zod';

import type {
  PlannedReminder,
  ReminderContent,
  ReminderData,
} from '@/features/reminders/utils/planReminders';
import { messages } from '@/i18n/messages';

const channelId = 'reminders';

const reminderDataSchema = z.union([
  z.object({ productId: z.string() }),
  z.object({ period: z.enum(['morning', 'evening']) }),
]);

// A nudge shows as a banner even while Dewy is open; called once at startup.
export function setUpNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

// Android 13 also needs a channel before it shows the permission question.
async function ensureChannel() {
  try {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: messages().reminders.channelName,
      importance: AndroidImportance.HIGH,
    });
  } catch {
    // Expo Go refuses to make channels; a nudge then shows in Expo's fallback channel and still arrives.
  }
}

export async function hasNotificationPermission() {
  const { granted } = await Notifications.getPermissionsAsync();
  return granted;
}

// canAsk turns false once Android stops showing its question to Dewy.
export async function readNotificationPermission() {
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  return { allowed: granted, canAsk: canAskAgain };
}

// Android shows its question once; after a refusal the request answers no at once. A failure counts as no.
export async function requestNotificationPermission() {
  try {
    await ensureChannel();
    if (await hasNotificationPermission()) {
      return true;
    }
    const { granted } = await Notifications.requestPermissionsAsync();
    return granted;
  } catch {
    return false;
  }
}

// Each logout counts up, so a swap queued or running for the account that left stops and leaves nothing behind.
let logouts = 0;

let lastChange: Promise<void> = Promise.resolve();

// Swaps and clears each cancel app-wide, so all of them take turns here, whoever asked.
function queueChange(change: () => Promise<void>) {
  const run = lastChange.then(change);
  lastChange = run.catch(() => undefined);
  return run;
}

// Swaps every scheduled nudge for the plan, so a removed product or a turned-off nudge leaves nothing behind.
export function applyReminderPlan(plan: readonly PlannedReminder[]) {
  const started = logouts;
  return queueChange(async () => {
    await ensureChannel();
    if (logouts !== started) {
      return;
    }
    // Android may still be about to deliver a planned Expiring soon nudge whose time has passed, so it stays as it is.
    const now = Date.now();
    const due = new Set(
      plan
        .filter(
          (reminder) => reminder.trigger.kind === 'once' && reminder.trigger.date.getTime() <= now,
        )
        .map((reminder) => reminder.id),
    );
    if (due.size === 0) {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } else {
      for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
        if (!due.has(identifier)) {
          await Notifications.cancelScheduledNotificationAsync(identifier);
        }
      }
    }
    for (const reminder of plan) {
      if (logouts !== started) {
        break;
      }
      if (due.has(reminder.id)) {
        continue;
      }
      await Notifications.scheduleNotificationAsync({
        identifier: reminder.id,
        content: reminder.content,
        trigger:
          reminder.trigger.kind === 'daily'
            ? {
                type: Notifications.SchedulableTriggerInputTypes.DAILY,
                hour: reminder.trigger.hour,
                minute: reminder.trigger.minute,
                channelId,
              }
            : {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: reminder.trigger.date,
                channelId,
              },
      });
    }
    if (logouts !== started) {
      await Notifications.cancelAllScheduledNotificationsAsync();
    }
  });
}

export async function showReminderNow(content: ReminderContent) {
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({ content, trigger: { channelId } });
}

// After a logout nothing is left: no scheduled nudge, nothing of Dewy's in the tray, and no tap to replay.
export function clearReminders() {
  logouts += 1;
  return queueChange(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
    Notifications.clearLastNotificationResponse();
  });
}

// Calls onTap for the tap that launched Dewy, then for each later one.
export function listenForReminderTaps(onTap: (data: ReminderData) => void) {
  function handle(response: Notifications.NotificationResponse) {
    Notifications.clearLastNotificationResponse();
    const data = reminderDataSchema.safeParse(response.notification.request.content.data);
    if (data.success) {
      onTap(data.data);
    }
  }
  const launch = Notifications.getLastNotificationResponse();
  if (launch) {
    handle(launch);
  }
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}

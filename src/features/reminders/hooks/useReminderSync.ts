import { useEffect, useRef } from 'react';

import { useProducts } from '@/features/products/hooks/useProducts';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { applyReminderPlan } from '@/features/reminders/services/notificationService';
import { planReminders } from '@/features/reminders/utils/planReminders';
import { useLanguage, useMessages } from '@/i18n/useMessages';

// Keeps the scheduled nudges equal to what the profile and the shelf call for, from the first start on.
export function useReminderSync() {
  const profile = useProfile().data;
  const products = useProducts().data;
  const { language } = useLanguage();
  const messages = useMessages();
  const appliedKey = useRef<string | null>(null);

  useEffect(() => {
    if (!profile || !products) {
      return;
    }
    const plan = planReminders(profile, products, new Date(), messages);
    // With the language in it, a switch also renames the channel while every nudge is off and the plan is empty.
    const key = JSON.stringify([language, plan]);
    if (key === appliedKey.current) {
      return;
    }
    appliedKey.current = key;
    // A failed swap is tried again with the next change.
    applyReminderPlan(plan).catch(() => {
      if (appliedKey.current === key) {
        appliedKey.current = null;
      }
    });
  }, [profile, products, language, messages]);
}

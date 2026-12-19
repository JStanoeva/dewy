import type { Product } from '@/features/products/types';
import { getUsesLeft, isRunningLow } from '@/features/products/utils/usesLeft';
import type { ReminderContent } from '@/features/reminders/utils/planReminders';
import type { Messages } from '@/i18n/en';

type RunningLowProduct = Pick<
  Product,
  'id' | 'name' | 'status' | 'sizeMl' | 'startFraction' | 'category' | 'lowNotifiedAt'
>;

// The Running low notification a saved tick should show, or null when this bottle needs none.
export function runningLowNotice(
  product: RunningLowProduct,
  uses: number,
  threshold: number,
  messages: Messages,
): ReminderContent | null {
  if (product.status !== 'owned' || product.lowNotifiedAt !== null) {
    return null;
  }
  const usesLeft = getUsesLeft(product, uses);
  if (usesLeft === null || !isRunningLow(usesLeft, threshold)) {
    return null;
  }
  const { lowTitle, lowBody, lowEmpty } = messages.reminders;
  const body = usesLeft === 0 ? lowEmpty : lowBody(messages.amount.aboutUsesLeft(usesLeft));
  return { title: lowTitle(product.name), body, data: { productId: product.id } };
}

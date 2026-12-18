import type { RoutineStep } from '@/features/routines/types';
import type { Period } from '@/theme/period';

export type RoutineMembership = {
  period: Period;
  stepNumber: number;
};

export const ritualOrder: readonly Period[] = ['morning', 'evening'];

// Steps arrive in ritual order, so a step's number is its place among its period's steps.
export function routineMemberships(
  steps: readonly Pick<RoutineStep, 'period' | 'productId'>[],
  productId: string,
): RoutineMembership[] {
  return ritualOrder.flatMap((period) => {
    const index = steps
      .filter((step) => step.period === period)
      .findIndex((step) => step.productId === productId);
    return index === -1 ? [] : [{ period, stepNumber: index + 1 }];
  });
}

// Which of the product card's routine texts fits, or null for a product in no routine.
export function routinesOf(periods: readonly Period[]): Period | 'both' | null {
  if (periods.includes('morning') && periods.includes('evening')) {
    return 'both';
  }
  return periods[0] ?? null;
}

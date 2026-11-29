import type { BottleShape } from '@/components/BottleIllustration';
import type { Active, Category } from '@/features/products/constants';
import type { Period } from '@/theme/period';
import type { LocalDate } from '@/utils/localDate';

export type RoutineStep = {
  id: string;
  productId: string;
  period: Period;
  position: number;
  // ISO weekdays, Monday = 1 … Sunday = 7.
  weekdays: number[];
  durationSeconds: number;
  waitMinutes: number | null;
  createdAt: string;
  product: {
    name: string;
    brand: string | null;
    category: Category;
    packaging: BottleShape;
    photoPath: string | null;
    // The ritual tips are made from these.
    actives: Active[];
  };
};

// From effectiveFrom on, these ISO weekdays have a step in either ritual; [] when none do.
export type WeekdayHistoryEntry = { effectiveFrom: LocalDate; weekdays: number[] };

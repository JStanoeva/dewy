import { useQuery } from '@tanstack/react-query';

import { listWeekdayHistory } from '@/features/routines/services/routineService';
import type { WeekdayHistoryEntry } from '@/features/routines/types';
import { listRitualDays, type RitualStamp } from '@/features/today/services/ritualDayService';

export type StreakHistory = { stamps: RitualStamp[]; weekdayHistory: WeekdayHistoryEntry[] };

// Under ['completions'], so ticks, unticks, stamps, product deletes and step removals refresh the streak.
export function useStreakHistory() {
  return useQuery({
    queryKey: ['completions', 'ritualDays', 'history'],
    queryFn: async (): Promise<StreakHistory> => {
      const [stamps, weekdayHistory] = await Promise.all([listRitualDays(), listWeekdayHistory()]);
      return { stamps, weekdayHistory };
    },
  });
}

import { z } from 'zod';

import { supabase } from '@/lib/supabase';
import type { Period } from '@/theme/period';
import { isValidLocalDate, type LocalDate } from '@/utils/localDate';

export type RitualStamp = { localDate: LocalDate; period: Period };

const ritualDayRowSchema = z.object({ period: z.enum(['morning', 'evening']) });
const ritualStampRowSchema = z.object({
  local_date: z.string().refine(isValidLocalDate),
  period: z.enum(['morning', 'evening']),
});

// Every done stamp, newest first, so the 1000-row cap only ever drops the oldest days.
export async function listRitualDays(): Promise<RitualStamp[]> {
  const { data, error } = await supabase
    .from('ritual_days')
    .select('local_date, period')
    .order('local_date', { ascending: false })
    .limit(1000);
  if (error) {
    throw error;
  }
  return z
    .array(ritualStampRowSchema)
    .parse(data)
    .map((row) => ({ localDate: row.local_date, period: row.period }));
}

// The rituals already stamped done on that ritual day.
export async function listDonePeriods(localDate: LocalDate): Promise<Period[]> {
  const { data, error } = await supabase
    .from('ritual_days')
    .select('period')
    .eq('local_date', localDate);
  if (error) {
    throw error;
  }
  return z
    .array(ritualDayRowSchema)
    .parse(data)
    .map((row) => row.period);
}

// The day's done stamp for a finished ritual; one already saved (from another phone) is ignored.
export async function markRitualDone(localDate: LocalDate, period: Period): Promise<void> {
  const { error } = await supabase
    .from('ritual_days')
    .upsert(
      { local_date: localDate, period },
      { onConflict: 'user_id,local_date,period', ignoreDuplicates: true },
    );
  if (error) {
    throw error;
  }
}

export async function clearRitualDone(localDate: LocalDate, period: Period): Promise<void> {
  const { error } = await supabase
    .from('ritual_days')
    .delete()
    .eq('local_date', localDate)
    .eq('period', period);
  if (error) {
    throw error;
  }
}

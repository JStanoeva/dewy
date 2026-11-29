import { z } from 'zod';

import { actives, categories, packagings } from '@/features/products/constants';
import type { RoutineStepInput } from '@/features/routines/schemas/routineStepSchema';
import type { RoutineStep, WeekdayHistoryEntry } from '@/features/routines/types';
import { supabase } from '@/lib/supabase';
import type { Period } from '@/theme/period';
import { isValidLocalDate } from '@/utils/localDate';

const stepColumns =
  'id, product_id, period, position, weekdays, duration_seconds, wait_minutes, created_at, product:products(name, brand, category, packaging, photo_path, actives)';

// Generated types only say "string" and "number[]", so rows are parsed before use.
const stepRowSchema = z.object({
  id: z.string(),
  product_id: z.string(),
  period: z.enum(['morning', 'evening']),
  position: z.number(),
  weekdays: z.array(z.number().int().min(1).max(7)).min(1),
  duration_seconds: z.number(),
  wait_minutes: z.number().nullable(),
  created_at: z.string(),
  product: z.object({
    name: z.string(),
    brand: z.string().nullable(),
    category: z.enum(categories),
    packaging: z.enum(packagings),
    photo_path: z.string().nullable(),
    actives: z.array(z.enum(actives)),
  }),
});

function toRoutineStep(row: z.infer<typeof stepRowSchema>): RoutineStep {
  return {
    id: row.id,
    productId: row.product_id,
    period: row.period,
    position: row.position,
    weekdays: row.weekdays,
    durationSeconds: row.duration_seconds,
    waitMinutes: row.wait_minutes,
    createdAt: row.created_at,
    product: {
      name: row.product.name,
      brand: row.product.brand,
      category: row.product.category,
      packaging: row.product.packaging,
      photoPath: row.product.photo_path,
      actives: row.product.actives,
    },
  };
}

// Both periods at once, in routine order; ties (two steps saved at once) keep a stable order.
export async function listRoutineSteps(): Promise<RoutineStep[]> {
  const { data, error } = await supabase
    .from('routine_steps')
    .select(stepColumns)
    .order('position')
    .order('created_at')
    .order('id');
  if (error) {
    throw error;
  }
  return z.array(stepRowSchema).parse(data).map(toRoutineStep);
}

// Null when the step is gone (removed elsewhere) or isn't the caller's.
export async function getRoutineStep(id: string): Promise<RoutineStep | null> {
  const { data, error } = await supabase
    .from('routine_steps')
    .select(stepColumns)
    .eq('id', id)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data ? toRoutineStep(stepRowSchema.parse(data)) : null;
}

// One call adds the step to each ritual, at its end; if one ritual can't take it, neither gets it.
export async function addRoutineSteps(input: RoutineStepInput): Promise<void> {
  const { error } = await supabase.rpc('add_routine_steps', {
    p_product_id: input.productId,
    p_periods: input.periods,
    p_weekdays: input.weekdays,
    p_duration_seconds: input.durationSeconds,
    // Left out for no wait, so the function's null default applies.
    p_wait_minutes: input.waitMinutes ?? undefined,
  });
  if (error) {
    throw error;
  }
}

// Why an add was refused: the product is already in a ticked ritual, or it has been deleted.
export function createStepConflict(error: unknown): 'duplicate' | 'productGone' | null {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : null;
  if (code === '23505') {
    return 'duplicate';
  }
  return code === '23503' ? 'productGone' : null;
}

// The product and period never change here; null when the step is gone.
export async function updateRoutineStep(
  id: string,
  input: RoutineStepInput,
): Promise<RoutineStep | null> {
  const { data, error } = await supabase
    .from('routine_steps')
    .update({
      weekdays: input.weekdays,
      duration_seconds: input.durationSeconds,
      wait_minutes: input.waitMinutes,
    })
    .eq('id', id)
    .select(stepColumns)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data ? toRoutineStep(stepRowSchema.parse(data)) : null;
}

export async function deleteRoutineStep(id: string): Promise<void> {
  const { error } = await supabase.from('routine_steps').delete().eq('id', id);
  if (error) {
    throw error;
  }
}

// No .min(1): an empty list means no weekday has a step from that date on.
const weekdayHistoryRowSchema = z.object({
  effective_from: z.string().refine(isValidLocalDate),
  weekdays: z.array(z.number().int().min(1).max(7)),
});

// Fetched newest first, so the 1000-row cap only drops the oldest rows, then returned oldest first.
export async function listWeekdayHistory(): Promise<WeekdayHistoryEntry[]> {
  const { data, error } = await supabase
    .from('routine_weekday_history')
    .select('effective_from, weekdays')
    .order('effective_from', { ascending: false })
    .limit(1000);
  if (error) {
    throw error;
  }
  return z
    .array(weekdayHistoryRowSchema)
    .parse(data)
    .reverse()
    .map((row) => ({ effectiveFrom: row.effective_from, weekdays: row.weekdays }));
}

// stepIds must list every one of the period's steps once, in the new order.
export async function reorderRoutineSteps(period: Period, stepIds: string[]): Promise<void> {
  const { error } = await supabase.rpc('reorder_routine_steps', {
    p_period: period,
    p_step_ids: stepIds,
  });
  if (error) {
    throw error;
  }
}

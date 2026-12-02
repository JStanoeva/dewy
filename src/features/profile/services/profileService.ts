import type { FirstRitualStep } from '@/features/onboarding/utils/firstRituals';
import { skinConcerns, skinGoals, skinTypes } from '@/features/profile/constants';
import type { SkinDetails } from '@/features/profile/schemas/skinDetailsSchema';
import type { NudgeSettings, Profile } from '@/features/profile/types';
import { supabase } from '@/lib/supabase';
import { parseAppearance, type Appearance } from '@/theme/appearance';
import type { Tables, TablesUpdate } from '@/types/database.types';

const profileColumns =
  'id, display_name, created_at, skin_type, concerns, skin_goals, onboarding_completed_at, morning_reminder_enabled, morning_reminder_time, evening_reminder_enabled, evening_reminder_time, expiry_alerts_enabled, expiry_lead_days, low_alerts_enabled, low_uses_threshold, theme';

type ProfileRow = Pick<
  Tables<'profiles'>,
  | 'id'
  | 'display_name'
  | 'created_at'
  | 'skin_type'
  | 'concerns'
  | 'skin_goals'
  | 'onboarding_completed_at'
  | 'morning_reminder_enabled'
  | 'morning_reminder_time'
  | 'evening_reminder_enabled'
  | 'evening_reminder_time'
  | 'expiry_alerts_enabled'
  | 'expiry_lead_days'
  | 'low_alerts_enabled'
  | 'low_uses_threshold'
  | 'theme'
>;

// The profile feeds the root gate, so a value this app version does not know is left out instead of failing.
function knownOnly<T extends string>(options: readonly T[], stored: readonly string[]): T[] {
  return options.filter((option) => stored.includes(option));
}

function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    displayName: row.display_name,
    createdAt: row.created_at,
    skinType: skinTypes.find((type) => type === row.skin_type) ?? null,
    concerns: knownOnly(skinConcerns, row.concerns),
    skinGoals: knownOnly(skinGoals, row.skin_goals),
    onboardingCompletedAt: row.onboarding_completed_at,
    morningReminderEnabled: row.morning_reminder_enabled,
    morningReminderTime: row.morning_reminder_time,
    eveningReminderEnabled: row.evening_reminder_enabled,
    eveningReminderTime: row.evening_reminder_time,
    expiryAlertsEnabled: row.expiry_alerts_enabled,
    expiryLeadDays: row.expiry_lead_days,
    lowAlertsEnabled: row.low_alerts_enabled,
    lowUsesThreshold: row.low_uses_threshold,
    theme: parseAppearance(row.theme),
  };
}

// A field left out stays undefined, which the request drops, so only the given columns change.
function toNudgeColumns(nudges: Partial<NudgeSettings>): TablesUpdate<'profiles'> {
  return {
    morning_reminder_enabled: nudges.morningReminderEnabled,
    morning_reminder_time: nudges.morningReminderTime,
    evening_reminder_enabled: nudges.eveningReminderEnabled,
    evening_reminder_time: nudges.eveningReminderTime,
    expiry_alerts_enabled: nudges.expiryAlertsEnabled,
    expiry_lead_days: nudges.expiryLeadDays,
    low_alerts_enabled: nudges.lowAlertsEnabled,
    low_uses_threshold: nudges.lowUsesThreshold,
  };
}

export async function getProfile(): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').select(profileColumns).single();
  if (error) {
    throw error;
  }
  return toProfile(data);
}

// Returns the whole saved profile, so the cache and the scheduled nudges follow without a refetch.
export async function updateNudges(
  userId: string,
  nudges: Partial<NudgeSettings>,
): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update(toNudgeColumns(nudges))
    .eq('id', userId)
    .select(profileColumns)
    .single();
  if (error) {
    throw error;
  }
  return toProfile(data);
}

// Always sends all three, so a cleared form saves as empty instead of leaving the old values.
export async function updateSkinDetails(userId: string, details: SkinDetails): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      skin_type: details.skinType,
      concerns: details.concerns,
      skin_goals: details.skinGoals,
    })
    .eq('id', userId)
    .select(profileColumns)
    .single();
  if (error) {
    throw error;
  }
  return toProfile(data);
}

export async function updateDisplayName(userId: string, name: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ display_name: name })
    .eq('id', userId)
    .select(profileColumns)
    .single();
  if (error) {
    throw error;
  }
  return toProfile(data);
}

export async function updateTheme(userId: string, theme: Appearance): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ theme })
    .eq('id', userId)
    .select(profileColumns)
    .single();
  if (error) {
    throw error;
  }
  return toProfile(data);
}

// Returns the saved timestamp, so the caller can switch the app to the tabs without a refetch.
export async function completeOnboarding(userId: string): Promise<string> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq('id', userId)
    .select('onboarding_completed_at')
    .single();
  if (error) {
    throw error;
  }
  if (data.onboarding_completed_at === null) {
    throw new Error('Onboarding was not saved');
  }
  return data.onboarding_completed_at;
}

// One transaction saves the rituals, the nudges and the timestamp, so they fail together; a retry adds no step twice.
export async function finishOnboarding({
  steps,
  nudges,
}: {
  steps: readonly FirstRitualStep[];
  nudges: NudgeSettings;
}): Promise<string> {
  const { data, error } = await supabase.rpc('finish_onboarding', {
    p_steps: steps.map((step) => ({
      product_id: step.productId,
      period: step.period,
      duration_seconds: step.durationSeconds,
    })),
    p_morning_enabled: nudges.morningReminderEnabled,
    p_morning_time: nudges.morningReminderTime,
    p_evening_enabled: nudges.eveningReminderEnabled,
    p_evening_time: nudges.eveningReminderTime,
    p_expiry_enabled: nudges.expiryAlertsEnabled,
    p_expiry_lead_days: nudges.expiryLeadDays,
    p_low_enabled: nudges.lowAlertsEnabled,
    p_low_threshold: nudges.lowUsesThreshold,
  });
  if (error) {
    throw error;
  }
  return data;
}

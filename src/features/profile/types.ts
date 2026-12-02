import type { SkinConcern, SkinGoal, SkinType } from '@/features/profile/constants';
import type { Appearance } from '@/theme/appearance';

export type Profile = {
  id: string;
  displayName: string;
  createdAt: string;
  // Optional skin details, in form order; unknown stored values are left out.
  skinType: SkinType | null;
  concerns: SkinConcern[];
  skinGoals: SkinGoal[];
  // Null until the account finishes or skips onboarding.
  onboardingCompletedAt: string | null;
  morningReminderEnabled: boolean;
  // 'HH:MM:SS', as the database returns a time.
  morningReminderTime: string;
  eveningReminderEnabled: boolean;
  eveningReminderTime: string;
  expiryAlertsEnabled: boolean;
  expiryLeadDays: number;
  lowAlertsEnabled: boolean;
  // Also what "running low" means on the Shelf and Details, whether or not the nudge is on.
  lowUsesThreshold: number;
  // The Appearance pick; the root applies it when it changes, so a login or another phone's pick arrives.
  theme: Appearance;
};

// The four nudges' switches and choices, as onboarding step 3 saves them.
export type NudgeSettings = Pick<
  Profile,
  | 'morningReminderEnabled'
  | 'morningReminderTime'
  | 'eveningReminderEnabled'
  | 'eveningReminderTime'
  | 'expiryAlertsEnabled'
  | 'expiryLeadDays'
  | 'lowAlertsEnabled'
  | 'lowUsesThreshold'
>;

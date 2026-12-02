import { useMutation, useQueryClient } from '@tanstack/react-query';

import { nudgesScope } from '@/features/profile/hooks/useUpdateNudges';
import { updateTheme } from '@/features/profile/services/profileService';
import type { Profile } from '@/features/profile/types';
import type { Appearance } from '@/theme/appearance';

// Settings ignores a new pick while any theme save runs, even one started before it was reopened.
export const themeKey = ['updateTheme'];

type ThemeVariables = { userId: string; theme: Appearance };

// Queued behind any nudge still saving, so that nudge's returned row can't put the old theme back.
export function useUpdateTheme() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: themeKey,
    mutationFn: ({ userId, theme }: ThemeVariables) => updateTheme(userId, theme),
    scope: nudgesScope,
    // Cancels a refetch that may still carry the old theme, which the root would apply, and touches only the theme.
    onSuccess: async (saved, { userId }) => {
      // Checked before the cancel, so after a logout or an account switch the next profile load still lands.
      if (queryClient.getQueryData<Profile>(['profile'])?.id !== userId) {
        return;
      }
      await queryClient.cancelQueries({ queryKey: ['profile'] });
      queryClient.setQueryData<Profile>(
        ['profile'],
        (profile) => profile && { ...profile, theme: saved.theme },
      );
    },
  });
}

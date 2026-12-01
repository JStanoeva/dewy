import { useMutation, useQueryClient } from '@tanstack/react-query';

import { nudgesScope } from '@/features/profile/hooks/useUpdateNudges';
import { updateDisplayName } from '@/features/profile/services/profileService';
import type { Profile } from '@/features/profile/types';

type DisplayNameVariables = { userId: string; name: string };

// Queued behind any nudge still saving, so that nudge's returned row can't put the old name back.
export function useUpdateDisplayName() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, name }: DisplayNameVariables) => updateDisplayName(userId, name),
    scope: nudgesScope,
    // Cancels a refetch that may still carry the old name, and touches only the name, so a nudge changed meanwhile stays.
    onSuccess: async (saved, { userId }) => {
      // Checked before the cancel, so after a logout or an account switch the next profile load still lands.
      if (queryClient.getQueryData<Profile>(['profile'])?.id !== userId) {
        return;
      }
      await queryClient.cancelQueries({ queryKey: ['profile'] });
      queryClient.setQueryData<Profile>(
        ['profile'],
        (profile) => profile && { ...profile, displayName: saved.displayName },
      );
    },
  });
}

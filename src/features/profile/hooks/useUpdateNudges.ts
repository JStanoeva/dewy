import { useMutation, useQueryClient } from '@tanstack/react-query';

import { updateNudges } from '@/features/profile/services/profileService';
import type { NudgeSettings, Profile } from '@/features/profile/types';
import { handOverRollback, isLastQueued } from '@/lib/queuedChanges';

const nudgesKey = ['updateNudges'];
// A switch and a tile save one at a time, in the order they were changed; skin details and name saves join the same queue.
export const nudgesScope = { id: 'nudges' };

type NudgesVariables = { userId: string; nudges: Partial<NudgeSettings> };

// Changes show at once; useReminderSync reschedules from ['profile'] whenever it changes.
export function useUpdateNudges() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: nudgesKey,
    mutationFn: ({ userId, nudges }: NudgesVariables) => updateNudges(userId, nudges),
    scope: nudgesScope,
    onMutate: async ({ nudges }) => {
      await queryClient.cancelQueries({ queryKey: ['profile'] });
      const old = queryClient.getQueryData<Profile>(['profile']);
      if (!old) {
        return undefined;
      }
      queryClient.setQueryData<Profile>(['profile'], { ...old, ...nudges });
      const before: Partial<NudgeSettings> = {};
      for (const field of Object.keys(nudges) as (keyof NudgeSettings)[]) {
        Object.assign(before, { [field]: old[field] });
      }
      return { before };
    },
    // Only the fields this change touched go back, so a later change saved or queued in the meantime stays.
    onError: (_error, variables, context) => {
      // After a logout or an account switch, the old account's values stay out of the next one.
      if (!context || queryClient.getQueryData<Profile>(['profile'])?.id !== variables.userId) {
        return;
      }
      const before = handOverRollback(queryClient, nudgesKey, variables, context.before);
      queryClient.setQueryData<Profile>(
        ['profile'],
        (profile) => profile && { ...profile, ...before },
      );
    },
    // A refetch started during the save may still carry the old row; while another change waits, the saved row would undo it on screen.
    onSuccess: async (profile, variables) => {
      // Checked before the cancel, so after a logout or an account switch the next profile load still lands.
      if (queryClient.getQueryData<Profile>(['profile'])?.id !== variables.userId) {
        return;
      }
      await queryClient.cancelQueries({ queryKey: ['profile'] });
      if (isLastQueued(queryClient, nudgesKey, variables)) {
        queryClient.setQueryData(['profile'], profile);
      }
    },
  });
}

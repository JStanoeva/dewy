import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { Profile } from '@/features/profile/types';
import type { RoutineStepInput } from '@/features/routines/schemas/routineStepSchema';
import {
  addRoutineSteps,
  deleteRoutineStep,
  reorderRoutineSteps,
  updateRoutineStep,
} from '@/features/routines/services/routineService';
import type { RoutineStep } from '@/features/routines/types';
import { handOverRollback, isLastQueued } from '@/lib/queuedChanges';
import type { Period } from '@/theme/period';

export function useAddRoutineSteps() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addRoutineSteps,
    // Returning the refetch keeps Save busy until Routines, the Shelf tags and the Details chips are fresh.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['routineSteps'], exact: true }),
    // A product added to a ritual or deleted elsewhere gets its lock or leaves the picker once the lists reload.
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['routineSteps'], exact: true });
      queryClient.invalidateQueries({ queryKey: ['products'], exact: true });
    },
  });
}

type UpdateVariables = { id: string; input: RoutineStepInput };

export function useUpdateRoutineStep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: UpdateVariables) => updateRoutineStep(id, input),
    // A null row means the step was removed elsewhere, which turns the editor into "not found".
    onSuccess: (step, { id }) => {
      queryClient.setQueryData(['routineSteps', id], step);
      if (step) {
        // An edit never moves a step, and the row may predate an order still saving, so the list keeps its position.
        queryClient.setQueryData<RoutineStep[]>(['routineSteps'], (old) =>
          old?.map((item) => (item.id === id ? { ...step, position: item.position } : item)),
        );
      }
    },
    // Not awaited, so a failed save reports at once instead of after the refetch's retries.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['routineSteps'], exact: true });
    },
  });
}

const moveKey = ['moveRoutineStep'];
// Removals and orders save one at a time, so an order without a swiped step waits for its delete.
const orderScope = { id: 'routineStepOrder' };

// Never refetches or removes ['routineSteps', id]: either would make the closing editor flash "not found".
export function useRemoveRoutineStep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteRoutineStep,
    scope: orderScope,
    // The prefix also stops a by-id refetch that could bring back null once the step is gone.
    onMutate: () => queryClient.cancelQueries({ queryKey: ['routineSteps'] }),
    // The step's ticks stay, without their step, so the product keeps its counted uses.
    onSuccess: (_data, id) => {
      queryClient.setQueryData<RoutineStep[]>(['routineSteps'], (old) =>
        old?.filter((step) => step.id !== id),
      );
      // A queued order refetches once it's saved; refetching before then could flash the old order.
      if (queryClient.isMutating({ mutationKey: moveKey }) === 0) {
        queryClient.invalidateQueries({ queryKey: ['routineSteps'], exact: true });
      }
      queryClient.invalidateQueries({ queryKey: ['completions'] });
    },
  });
}

type MoveVariables = { period: Period; stepIds: string[] };

// The server's order within a period: position, then created_at, then id.
function serverOrder(a: RoutineStep, b: RoutineStep) {
  if (a.position !== b.position) {
    return a.position - b.position;
  }
  const time = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (time !== 0) {
    return time;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// Routines and Today show the list's order filtered by period, so the period's steps go last, in the server's order.
function withPositions(
  steps: RoutineStep[],
  period: Period,
  positions: Partial<Record<string, number>>,
) {
  const placed = steps.map((step) =>
    step.id in positions ? { ...step, position: positions[step.id] ?? step.position } : step,
  );
  return [
    ...placed.filter((step) => step.period !== period),
    ...placed.filter((step) => step.period === period).sort(serverOrder),
  ];
}

export function useMoveRoutineStep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: moveKey,
    mutationFn: ({ period, stepIds }: MoveVariables) => reorderRoutineSteps(period, stepIds),
    scope: orderScope,
    // Shows the new order at once and keeps only the moved steps' old positions, so a failure never brings back a removed step.
    onMutate: async ({ period, stepIds }) => {
      const accountId = queryClient.getQueryData<Profile>(['profile'])?.id;
      await queryClient.cancelQueries({ queryKey: ['routineSteps'], exact: true });
      const before: Record<string, number> = {};
      for (const step of queryClient.getQueryData<RoutineStep[]>(['routineSteps']) ?? []) {
        if (stepIds.includes(step.id)) {
          before[step.id] = step.position;
        }
      }
      const positions = Object.fromEntries(stepIds.map((id, position) => [id, position]));
      queryClient.setQueryData<RoutineStep[]>(
        ['routineSteps'],
        (old) => old && withPositions(old, period, positions),
      );
      return { before, accountId };
    },
    // Refetches after the last queued order only, so an earlier one can't flash back in between.
    onSuccess: (_data, variables) => {
      if (isLastQueued(queryClient, moveKey, variables)) {
        queryClient.invalidateQueries({ queryKey: ['routineSteps'], exact: true });
      }
    },
    onError: (_error, variables, context) => {
      // After a logout or an account switch, the old account's steps stay out of the next one.
      if (
        context?.accountId &&
        queryClient.getQueryData<Profile>(['profile'])?.id === context.accountId
      ) {
        const before = handOverRollback(queryClient, moveKey, variables, context.before);
        queryClient.setQueryData<RoutineStep[]>(
          ['routineSteps'],
          (old) => old && withPositions(old, variables.period, before),
        );
      }
      // Not awaited, so the error shows at once; the prefix also turns a step removed elsewhere into "not found".
      if (isLastQueued(queryClient, moveKey, variables)) {
        queryClient.invalidateQueries({ queryKey: ['routineSteps'] });
      }
    },
  });
}

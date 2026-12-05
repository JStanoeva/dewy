import type { MutationKey, QueryClient } from '@tanstack/react-query';

// A logout's clear() drops pending changes from the cache while they still run, so this checks the others instead of counting itself.
export function isLastQueued(
  queryClient: QueryClient,
  mutationKey: MutationKey,
  variables: unknown,
) {
  return queryClient
    .getMutationCache()
    .findAll({ mutationKey, status: 'pending' })
    .every((mutation) => mutation.state.variables === variables);
}

// A failed change gives each earlier value to the next queued change that also set it, which restores it if it fails too; the rest is put back now.
export function handOverRollback<T extends object>(
  queryClient: QueryClient,
  mutationKey: MutationKey,
  variables: unknown,
  before: T,
): Partial<T> {
  const pending = queryClient.getMutationCache().findAll({ mutationKey, status: 'pending' });
  // A change a logout dropped leaves the cache alone, because the cache was loaded again after the logout.
  if (!pending.some((mutation) => mutation.state.variables === variables)) {
    return {};
  }
  const queued = pending
    .filter((mutation) => mutation.state.variables !== variables)
    .flatMap((mutation) => {
      const context = mutation.state.context as { before: T } | undefined;
      return context ? [context.before] : [];
    });
  const putBack: Partial<T> = {};
  for (const key of Object.keys(before) as (keyof T)[]) {
    const next = queued.find((later) => key in later);
    if (next) {
      next[key] = before[key];
    } else {
      putBack[key] = before[key];
    }
  }
  return putBack;
}

import {
  MutationObserver,
  QueryClient,
  QueryObserver,
  type MutationObserverOptions,
  type UseMutationResult,
} from '@tanstack/react-query';

import { useFinishOnboarding } from '@/features/profile/hooks/useFinishOnboarding';
import { finishOnboarding } from '@/features/profile/services/profileService';
import type { NudgeSettings, Profile } from '@/features/profile/types';

let mockQueryClient: QueryClient;

// The hook runs outside React: useMutation hands back its options, and a real observer runs them.
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual<object>('@tanstack/react-query'),
  useQueryClient: () => mockQueryClient,
  useMutation: (options: unknown) => options,
}));
jest.mock('@/features/profile/services/profileService', () => ({
  finishOnboarding: jest.fn(),
}));

const mockFinishOnboarding = jest.mocked(finishOnboarding);
const finishOnboardingOptions = useFinishOnboarding;

const accountA: Profile = {
  id: 'A',
  displayName: 'Ana',
  createdAt: '2026-11-01T09:00:00+00:00',
  skinType: 'oily',
  concerns: [],
  skinGoals: [],
  onboardingCompletedAt: null,
  morningReminderEnabled: true,
  morningReminderTime: '08:00:00',
  eveningReminderEnabled: true,
  eveningReminderTime: '21:30:00',
  expiryAlertsEnabled: true,
  expiryLeadDays: 14,
  lowAlertsEnabled: true,
  lowUsesThreshold: 5,
  theme: 'auto',
};
const accountB: Profile = {
  ...accountA,
  id: 'B',
  displayName: 'Bea',
  skinType: null,
};
const nudges: NudgeSettings = {
  morningReminderEnabled: false,
  morningReminderTime: '07:15:00',
  eveningReminderEnabled: true,
  eveningReminderTime: '22:00:00',
  expiryAlertsEnabled: false,
  expiryLeadDays: 30,
  lowAlertsEnabled: true,
  lowUsesThreshold: 3,
};
const answers = { steps: [], nudges };
const savedAt = '2026-11-02T10:15:00+00:00';

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function start<TData, TVariables, TContext>(
  mutation: UseMutationResult<TData, Error, TVariables, TContext>,
  variables: TVariables,
) {
  const options = mutation as unknown as MutationObserverOptions<
    TData,
    Error,
    TVariables,
    TContext
  >;
  return new MutationObserver(mockQueryClient, options).mutate(variables);
}

// Stands in for ProfileGate's first load after a sign-in; the test decides when it answers.
function loadProfile() {
  const answer = deferred<Profile>();
  const observer = new QueryObserver(mockQueryClient, {
    queryKey: ['profile'],
    queryFn: () => answer.promise,
  });
  const unsubscribe = observer.subscribe(() => undefined);
  return { answer, unsubscribe };
}

beforeEach(() => {
  mockQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  mockFinishOnboarding.mockReset();
});

afterEach(() => {
  mockQueryClient.clear();
});

describe('useFinishOnboarding', () => {
  it('stores the nudges and the timestamp for the same account and reloads the routine steps', async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    mockQueryClient.setQueryData(['routineSteps'], []);
    const save = deferred<string>();
    mockFinishOnboarding.mockReturnValue(save.promise);
    const saving = start(finishOnboardingOptions(), answers);
    await flush();
    save.resolve(savedAt);
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toEqual({
      ...accountA,
      ...nudges,
      onboardingCompletedAt: savedAt,
    });
    expect(mockQueryClient.getQueryState(['routineSteps'])?.isInvalidated).toBe(true);
  });

  it("leaves the next account's profile alone after an account switch", async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<string>();
    mockFinishOnboarding.mockReturnValue(save.promise);
    const saving = start(finishOnboardingOptions(), answers);
    await flush();
    mockQueryClient.clear();
    mockQueryClient.setQueryData(['profile'], accountB);
    save.resolve(savedAt);
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(accountB);
  });

  it("doesn't cancel the next account's first profile load", async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<string>();
    mockFinishOnboarding.mockReturnValue(save.promise);
    const saving = start(finishOnboardingOptions(), answers);
    await flush();
    mockQueryClient.clear();
    const gate = loadProfile();
    await flush();
    save.resolve(savedAt);
    await saving;
    gate.answer.resolve(accountB);
    await flush();
    gate.unsubscribe();
    expect(mockQueryClient.getQueryState(['profile'])?.status).toBe('success');
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(accountB);
  });

  it('writes nothing while no profile is cached', async () => {
    const save = deferred<string>();
    mockFinishOnboarding.mockReturnValue(save.promise);
    const saving = start(finishOnboardingOptions(), answers);
    await flush();
    save.resolve(savedAt);
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toBeUndefined();
  });

  it("doesn't cancel a profile load that starts after a save begun with no profile cached", async () => {
    const save = deferred<string>();
    mockFinishOnboarding.mockReturnValue(save.promise);
    const saving = start(finishOnboardingOptions(), answers);
    await flush();
    const gate = loadProfile();
    await flush();
    save.resolve(savedAt);
    await saving;
    gate.answer.resolve(accountB);
    await flush();
    gate.unsubscribe();
    expect(mockQueryClient.getQueryState(['profile'])?.status).toBe('success');
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(accountB);
  });

  it('fails without waiting for the products refetch it starts', async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    mockQueryClient.setQueryData(['products'], []);
    // Stands in for onboarding's mounted product list on a stalled connection: its refetch never answers.
    const products = new QueryObserver(mockQueryClient, {
      queryKey: ['products'],
      queryFn: () => new Promise<never[]>(() => undefined),
      // Fresh until the save's invalidate, so only that invalidate starts a fetch.
      staleTime: Infinity,
    });
    const unsubscribe = products.subscribe(() => undefined);
    mockFinishOnboarding.mockRejectedValue(new Error('offline'));
    const outcome = start(finishOnboardingOptions(), answers).then(
      () => 'saved',
      () => 'failed',
    );
    const first = await Promise.race([outcome, flush().then(() => 'still waiting')]);
    expect(first).toBe('failed');
    expect(mockQueryClient.getQueryState(['products'])?.fetchStatus).toBe('fetching');
    unsubscribe();
  });
});

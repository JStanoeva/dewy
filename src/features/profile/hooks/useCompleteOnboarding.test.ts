import {
  MutationObserver,
  QueryClient,
  QueryObserver,
  type MutationObserverOptions,
  type UseMutationResult,
} from '@tanstack/react-query';

import { useCompleteOnboarding } from '@/features/profile/hooks/useCompleteOnboarding';
import { completeOnboarding } from '@/features/profile/services/profileService';
import type { Profile } from '@/features/profile/types';

let mockQueryClient: QueryClient;

// The hook runs outside React: useMutation hands back its options, and a real observer runs them.
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual<object>('@tanstack/react-query'),
  useQueryClient: () => mockQueryClient,
  useMutation: (options: unknown) => options,
}));
jest.mock('@/features/profile/services/profileService', () => ({
  completeOnboarding: jest.fn(),
}));

const mockCompleteOnboarding = jest.mocked(completeOnboarding);
const completeOnboardingOptions = useCompleteOnboarding;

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
  mockCompleteOnboarding.mockReset();
});

afterEach(() => {
  mockQueryClient.clear();
});

describe('useCompleteOnboarding', () => {
  it('stores the saved timestamp for the same account', async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<string>();
    mockCompleteOnboarding.mockReturnValue(save.promise);
    const saving = start(completeOnboardingOptions(), 'A');
    await flush();
    save.resolve(savedAt);
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toEqual({
      ...accountA,
      onboardingCompletedAt: savedAt,
    });
  });

  it("leaves the next account's profile alone after an account switch", async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<string>();
    mockCompleteOnboarding.mockReturnValue(save.promise);
    const saving = start(completeOnboardingOptions(), 'A');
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
    mockCompleteOnboarding.mockReturnValue(save.promise);
    const saving = start(completeOnboardingOptions(), 'A');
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
    mockCompleteOnboarding.mockReturnValue(save.promise);
    const saving = start(completeOnboardingOptions(), 'A');
    await flush();
    save.resolve(savedAt);
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toBeUndefined();
  });
});

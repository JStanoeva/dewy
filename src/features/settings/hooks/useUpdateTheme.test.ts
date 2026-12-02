import {
  MutationObserver,
  QueryClient,
  QueryObserver,
  type MutationObserverOptions,
  type UseMutationResult,
} from '@tanstack/react-query';

import { useUpdateNudges } from '@/features/profile/hooks/useUpdateNudges';
import { updateNudges, updateTheme } from '@/features/profile/services/profileService';
import type { Profile } from '@/features/profile/types';
import { useUpdateTheme } from '@/features/settings/hooks/useUpdateTheme';

let mockQueryClient: QueryClient;

// The hook runs outside React: useMutation hands back its options, and a real observer runs them.
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual<object>('@tanstack/react-query'),
  useQueryClient: () => mockQueryClient,
  useMutation: (options: unknown) => options,
}));
jest.mock('@/features/profile/services/profileService', () => ({
  updateTheme: jest.fn(),
  updateNudges: jest.fn(),
}));

const mockUpdateTheme = jest.mocked(updateTheme);
const mockUpdateNudges = jest.mocked(updateNudges);
const themeOptions = useUpdateTheme;
const nudgesOptions = useUpdateNudges;

const accountA: Profile = {
  id: 'A',
  displayName: 'Ana',
  createdAt: '2026-11-01T09:00:00+00:00',
  skinType: 'oily',
  concerns: ['sensitivity'],
  skinGoals: ['glow'],
  onboardingCompletedAt: '2026-11-01T09:05:00+00:00',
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
const accountB: Profile = { ...accountA, id: 'B', displayName: 'Bea', theme: 'light' };
const savedA: Profile = { ...accountA, theme: 'dark' };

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
  variables: NoInfer<TVariables>,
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
  mockUpdateTheme.mockReset();
  mockUpdateNudges.mockReset();
});

afterEach(() => {
  mockQueryClient.clear();
});

describe('useUpdateTheme', () => {
  it('stores the saved theme for the same account and keeps a nudge changed meanwhile', async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<Profile>();
    mockUpdateTheme.mockReturnValue(save.promise);
    const saving = start(themeOptions(), { userId: 'A', theme: 'dark' });
    await flush();
    mockQueryClient.setQueryData<Profile>(['profile'], { ...accountA, lowAlertsEnabled: false });
    save.resolve(savedA);
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toEqual({
      ...accountA,
      theme: 'dark',
      lowAlertsEnabled: false,
    });
  });

  it("waits for a nudge still saving, so the nudge's row can't put the old theme back", async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const nudgeSave = deferred<Profile>();
    mockUpdateNudges.mockReturnValue(nudgeSave.promise);
    mockUpdateTheme.mockResolvedValue({ ...savedA, morningReminderEnabled: false });
    const nudging = start(nudgesOptions(), {
      userId: 'A',
      nudges: { morningReminderEnabled: false },
    });
    const theming = start(themeOptions(), { userId: 'A', theme: 'dark' });
    await flush();
    expect(mockUpdateTheme).not.toHaveBeenCalled();
    nudgeSave.resolve({ ...accountA, morningReminderEnabled: false });
    await Promise.all([nudging, theming]);
    expect(mockQueryClient.getQueryData(['profile'])).toEqual({
      ...accountA,
      theme: 'dark',
      morningReminderEnabled: false,
    });
  });

  it('keeps the saved theme when a refetch that started before the save answers late', async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const refetch = deferred<Profile>();
    const observer = new QueryObserver(mockQueryClient, {
      queryKey: ['profile'],
      queryFn: () => refetch.promise,
    });
    const unsubscribe = observer.subscribe(() => undefined);
    await flush();
    mockUpdateTheme.mockResolvedValue(savedA);
    await start(themeOptions(), { userId: 'A', theme: 'dark' });
    refetch.resolve(accountA);
    await flush();
    unsubscribe();
    expect(mockQueryClient.getQueryData<Profile>(['profile'])?.theme).toBe('dark');
  });

  it("leaves the next account's profile alone after an account switch", async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<Profile>();
    mockUpdateTheme.mockReturnValue(save.promise);
    const saving = start(themeOptions(), { userId: 'A', theme: 'dark' });
    await flush();
    mockQueryClient.clear();
    mockQueryClient.setQueryData(['profile'], accountB);
    save.resolve(savedA);
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(accountB);
  });

  it("doesn't cancel the next account's first profile load", async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<Profile>();
    mockUpdateTheme.mockReturnValue(save.promise);
    const saving = start(themeOptions(), { userId: 'A', theme: 'dark' });
    await flush();
    mockQueryClient.clear();
    const gate = loadProfile();
    await flush();
    save.resolve(savedA);
    await saving;
    gate.answer.resolve(accountB);
    await flush();
    gate.unsubscribe();
    expect(mockQueryClient.getQueryState(['profile'])?.status).toBe('success');
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(accountB);
  });

  it('writes nothing while no profile is cached', async () => {
    const save = deferred<Profile>();
    mockUpdateTheme.mockReturnValue(save.promise);
    const saving = start(themeOptions(), { userId: 'A', theme: 'dark' });
    await flush();
    save.resolve(savedA);
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toBeUndefined();
  });
});

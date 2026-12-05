import {
  MutationObserver,
  QueryClient,
  QueryObserver,
  type MutationObserverOptions,
  type UseMutationResult,
} from '@tanstack/react-query';

import { useUpdateNudges } from '@/features/profile/hooks/useUpdateNudges';
import { updateNudges } from '@/features/profile/services/profileService';
import type { Profile } from '@/features/profile/types';

let mockQueryClient: QueryClient;

// The hook runs outside React: useMutation hands back its options, and a real observer runs them.
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual<object>('@tanstack/react-query'),
  useQueryClient: () => mockQueryClient,
  useMutation: (options: unknown) => options,
}));
jest.mock('@/features/profile/services/profileService', () => ({
  updateNudges: jest.fn(),
}));

const mockUpdateNudges = jest.mocked(updateNudges);
const nudgesOptions = useUpdateNudges;

const accountA: Profile = {
  id: 'A',
  displayName: 'Ana',
  createdAt: '2026-11-01T09:00:00+00:00',
  skinType: 'oily',
  concerns: [],
  skinGoals: [],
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
const accountB: Profile = {
  ...accountA,
  id: 'B',
  displayName: 'Bea',
  morningReminderEnabled: false,
};
type NudgesVariables = Parameters<ReturnType<typeof useUpdateNudges>['mutate']>[0];

const turnMorningOff: NudgesVariables = { userId: 'A', nudges: { morningReminderEnabled: false } };
const savedA: Profile = { ...accountA, morningReminderEnabled: false };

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
  mockUpdateNudges.mockReset();
});

afterEach(() => {
  mockQueryClient.clear();
});

describe('useUpdateNudges', () => {
  it('shows the change at once and stores the saved row for the same account', async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<Profile>();
    mockUpdateNudges.mockReturnValue(save.promise);
    const saving = start(nudgesOptions(), turnMorningOff);
    await flush();
    expect(mockQueryClient.getQueryData<Profile>(['profile'])?.morningReminderEnabled).toBe(false);
    save.resolve({ ...savedA, displayName: 'Ana from the server' });
    await saving;
    expect(mockQueryClient.getQueryData<Profile>(['profile'])?.displayName).toBe(
      'Ana from the server',
    );
  });

  it('puts the switch back after a failure for the same account', async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<Profile>();
    mockUpdateNudges.mockReturnValue(save.promise);
    const saving = start(nudgesOptions(), turnMorningOff).catch(() => undefined);
    await flush();
    save.reject(new Error('The request timed out.'));
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(accountA);
  });

  it("doesn't put the old account's switch into the next account after a failure", async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<Profile>();
    mockUpdateNudges.mockReturnValue(save.promise);
    const saving = start(nudgesOptions(), turnMorningOff).catch(() => undefined);
    await flush();
    mockQueryClient.clear();
    mockQueryClient.setQueryData(['profile'], accountB);
    save.reject(new Error('The request timed out.'));
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(accountB);
  });

  it("doesn't store the old account's row in the next account after a success", async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const saveA = deferred<Profile>();
    const saveB = deferred<Profile>();
    const savedB: Profile = { ...accountB, eveningReminderEnabled: false };
    mockUpdateNudges.mockReturnValueOnce(saveA.promise).mockReturnValueOnce(saveB.promise);
    const savingA = start(nudgesOptions(), turnMorningOff);
    await flush();
    mockQueryClient.clear();
    mockQueryClient.setQueryData(['profile'], accountB);
    // B's own save keeps one nudge save running, or clear() alone would keep A's row out.
    const savingB = start(nudgesOptions(), {
      userId: 'B',
      nudges: { eveningReminderEnabled: false },
    });
    await flush();
    saveA.resolve(savedA);
    await savingA;
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(savedB);
    saveB.resolve(savedB);
    await savingB;
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(savedB);
  });

  it("doesn't cancel the next account's first profile load", async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<Profile>();
    mockUpdateNudges.mockReturnValue(save.promise);
    const saving = start(nudgesOptions(), turnMorningOff);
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
    mockUpdateNudges.mockReturnValue(save.promise);
    const saving = start(nudgesOptions(), turnMorningOff);
    await flush();
    save.resolve(savedA);
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toBeUndefined();
  });

  describe('with a second change queued behind the first', () => {
    const pick = (morningReminderTime: string) => ({
      userId: 'A',
      nudges: { morningReminderTime },
    });
    const failed = () => new Error('Network request failed');
    const shown = () => mockQueryClient.getQueryData<Profile>(['profile']);

    function startTwo(first: NudgesVariables, second: NudgesVariables) {
      mockQueryClient.setQueryData(['profile'], accountA);
      const saveFirst = deferred<Profile>();
      const saveSecond = deferred<Profile>();
      mockUpdateNudges
        .mockReturnValueOnce(saveFirst.promise)
        .mockReturnValueOnce(saveSecond.promise);
      const savingFirst = start(nudgesOptions(), first).catch(() => undefined);
      const savingSecond = start(nudgesOptions(), second).catch(() => undefined);
      return { saveFirst, saveSecond, savingFirst, savingSecond };
    }

    it('goes back to the saved time when two picks of the morning time both fail', async () => {
      const two = startTwo(pick('08:30:00'), pick('09:00:00'));
      await flush();
      expect(shown()?.morningReminderTime).toBe('09:00:00');

      two.saveFirst.reject(failed());
      await two.savingFirst;
      await flush();
      expect(shown()?.morningReminderTime).toBe('09:00:00');

      two.saveSecond.reject(failed());
      await two.savingSecond;
      expect(shown()).toEqual(accountA);
    });

    it('keeps the first time when it saved and the second failed', async () => {
      const two = startTwo(pick('08:30:00'), pick('09:00:00'));
      await flush();
      two.saveFirst.resolve({ ...accountA, morningReminderTime: '08:30:00' });
      await two.savingFirst;
      await flush();
      expect(shown()?.morningReminderTime).toBe('09:00:00');

      two.saveSecond.reject(failed());
      await two.savingSecond;
      expect(shown()).toEqual({ ...accountA, morningReminderTime: '08:30:00' });
    });

    it('ends on the second save when the first failed', async () => {
      const two = startTwo(pick('08:30:00'), pick('09:00:00'));
      await flush();
      two.saveFirst.reject(failed());
      await two.savingFirst;
      await flush();

      two.saveSecond.resolve({ ...accountA, morningReminderTime: '09:00:00' });
      await two.savingSecond;
      expect(shown()).toEqual({ ...accountA, morningReminderTime: '09:00:00' });
    });

    it('puts back a failed change at once when the queued one changes another nudge', async () => {
      const two = startTwo(turnMorningOff, {
        userId: 'A',
        nudges: { eveningReminderTime: '22:00:00' },
      });
      await flush();
      two.saveFirst.reject(failed());
      await two.savingFirst;
      expect(shown()?.morningReminderEnabled).toBe(true);
      expect(shown()?.eveningReminderTime).toBe('22:00:00');

      await flush();
      two.saveSecond.reject(failed());
      await two.savingSecond;
      expect(shown()).toEqual(accountA);
    });

    it('goes back to the saved nudges when three changes fail and the middle one changes another nudge', async () => {
      mockQueryClient.setQueryData(['profile'], accountA);
      const changes: NudgesVariables[] = [
        turnMorningOff,
        { userId: 'A', nudges: { eveningReminderTime: '22:00:00' } },
        { userId: 'A', nudges: { morningReminderEnabled: true } },
      ];
      const saves = changes.map(() => deferred<Profile>());
      for (const save of saves) {
        mockUpdateNudges.mockReturnValueOnce(save.promise);
      }
      const saving = changes.map((change) => start(nudgesOptions(), change).catch(() => undefined));
      await flush();
      for (const [index, save] of saves.entries()) {
        save.reject(failed());
        await saving[index];
        await flush();
      }
      expect(shown()).toEqual(accountA);
    });
  });

  it('stores the saved row when the same account logged back in and its profile loaded before the save answered', async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<Profile>();
    mockUpdateNudges.mockReturnValue(save.promise);
    const saving = start(nudgesOptions(), turnMorningOff);
    await flush();
    mockQueryClient.clear();
    mockQueryClient.setQueryData(['profile'], accountA);
    save.resolve(savedA);
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(savedA);
  });

  it('keeps the reloaded profile when a change from before a logout fails after logging back in', async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<Profile>();
    mockUpdateNudges.mockReturnValue(save.promise);
    const saving = start(nudgesOptions(), {
      userId: 'A',
      nudges: { morningReminderTime: '08:30:00' },
    }).catch(() => undefined);
    await flush();
    mockQueryClient.clear();
    // Another phone moved the morning nudge while this one was logged out.
    const reloaded = { ...accountA, morningReminderTime: '07:00:00' };
    mockQueryClient.setQueryData(['profile'], reloaded);
    save.reject(new Error('Network request failed'));
    await saving;
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(reloaded);
  });

  it('lets the profile load finish when the same account logs straight back in', async () => {
    mockQueryClient.setQueryData(['profile'], accountA);
    const save = deferred<Profile>();
    mockUpdateNudges.mockReturnValue(save.promise);
    const saving = start(nudgesOptions(), turnMorningOff);
    await flush();
    mockQueryClient.clear();
    const gate = loadProfile();
    await flush();
    save.resolve(savedA);
    await saving;
    gate.answer.resolve(savedA);
    await flush();
    gate.unsubscribe();
    expect(mockQueryClient.getQueryState(['profile'])?.status).toBe('success');
    expect(mockQueryClient.getQueryData(['profile'])).toEqual(savedA);
  });
});

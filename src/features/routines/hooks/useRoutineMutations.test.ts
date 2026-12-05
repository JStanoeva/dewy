import {
  MutationObserver,
  QueryClient,
  type MutationObserverOptions,
  type UseMutationResult,
} from '@tanstack/react-query';

import {
  useMoveRoutineStep,
  useRemoveRoutineStep,
  useUpdateRoutineStep,
} from '@/features/routines/hooks/useRoutineMutations';
import {
  deleteRoutineStep,
  reorderRoutineSteps,
  updateRoutineStep,
} from '@/features/routines/services/routineService';
import type { RoutineStep } from '@/features/routines/types';

let mockQueryClient: QueryClient;

// The hook runs outside React: useMutation hands back its options, and a real observer runs them.
jest.mock('@tanstack/react-query', () => ({
  ...jest.requireActual<object>('@tanstack/react-query'),
  useQueryClient: () => mockQueryClient,
  useMutation: (options: unknown) => options,
}));
jest.mock('@/features/routines/services/routineService', () => ({
  addRoutineSteps: jest.fn(),
  deleteRoutineStep: jest.fn(),
  reorderRoutineSteps: jest.fn(),
  updateRoutineStep: jest.fn(),
}));

const mockReorder = jest.mocked(reorderRoutineSteps);
const mockDelete = jest.mocked(deleteRoutineStep);
const mockUpdate = jest.mocked(updateRoutineStep);
const moveOptions = useMoveRoutineStep;
const removeOptions = useRemoveRoutineStep;
const updateOptions = useUpdateRoutineStep;

function step(id: string, position: number): RoutineStep {
  return {
    id,
    productId: `product-${id}`,
    period: 'morning',
    position,
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    durationSeconds: 60,
    waitMinutes: null,
    createdAt: '2026-11-01T09:00:00+00:00',
    product: {
      name: `Product ${id}`,
      brand: null,
      category: 'moisturizer',
      packaging: 'jar',
      photoPath: null,
      actives: [],
    },
  };
}

const stepsA = [step('s1', 0), step('s2', 1)];
const stepsB = [step('b1', 0)];
const swap = { period: 'morning' as const, stepIds: ['s2', 's1'] };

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

const order = () =>
  mockQueryClient
    .getQueryData<RoutineStep[]>(['routineSteps'])
    ?.map((item) => `${item.id}@${item.position}`);

beforeEach(() => {
  mockQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  mockReorder.mockReset();
  mockDelete.mockReset();
  mockUpdate.mockReset();
});

afterEach(() => {
  mockQueryClient.clear();
});

describe('useMoveRoutineStep', () => {
  it('shows the new order at once and puts the old one back after a failure for the same account', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['routineSteps'], stepsA);
    const save = deferred<void>();
    mockReorder.mockReturnValue(save.promise);
    const saving = start(moveOptions(), swap).catch(() => undefined);
    await flush();
    expect(order()).toEqual(['s2@0', 's1@1']);
    save.reject(new Error('The request timed out.'));
    await saving;
    expect(order()).toEqual(['s1@0', 's2@1']);
  });

  it("doesn't put the old account's steps into the next account after a failure", async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['routineSteps'], stepsA);
    const save = deferred<void>();
    mockReorder.mockReturnValue(save.promise);
    const saving = start(moveOptions(), swap).catch(() => undefined);
    await flush();
    mockQueryClient.clear();
    mockQueryClient.setQueryData(['profile'], { id: 'B' });
    mockQueryClient.setQueryData(['routineSteps'], stepsB);
    save.reject(new Error('The request timed out.'));
    await saving;
    expect(order()).toEqual(['b1@0']);
  });

  it("doesn't create a step list the next account hasn't loaded yet", async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['routineSteps'], stepsA);
    const save = deferred<void>();
    mockReorder.mockReturnValue(save.promise);
    const saving = start(moveOptions(), swap).catch(() => undefined);
    await flush();
    mockQueryClient.clear();
    mockQueryClient.setQueryData(['profile'], { id: 'B' });
    save.reject(new Error('The request timed out.'));
    await saving;
    expect(mockQueryClient.getQueryData(['routineSteps'])).toBeUndefined();
  });

  it('rolls nothing back while no profile is cached, leaving it to the refetch', async () => {
    mockQueryClient.setQueryData(['routineSteps'], stepsA);
    const save = deferred<void>();
    mockReorder.mockReturnValue(save.promise);
    const saving = start(moveOptions(), swap).catch(() => undefined);
    await flush();
    save.reject(new Error('The request timed out.'));
    await saving;
    expect(order()).toEqual(['s2@0', 's1@1']);
  });

  describe('with a second order queued behind the first', () => {
    const threeSteps = [step('s1', 0), step('s2', 1), step('s3', 2)];
    const firstOrder = { period: 'morning' as const, stepIds: ['s2', 's1', 's3'] };
    const secondOrder = { period: 'morning' as const, stepIds: ['s3', 's2', 's1'] };
    const failed = () => new Error('Network request failed');

    function startTwo() {
      mockQueryClient.setQueryData(['profile'], { id: 'A' });
      mockQueryClient.setQueryData(['routineSteps'], threeSteps);
      const saveFirst = deferred<void>();
      const saveSecond = deferred<void>();
      mockReorder.mockReturnValueOnce(saveFirst.promise).mockReturnValueOnce(saveSecond.promise);
      const savingFirst = start(moveOptions(), firstOrder).catch(() => undefined);
      const savingSecond = start(moveOptions(), secondOrder).catch(() => undefined);
      return { saveFirst, saveSecond, savingFirst, savingSecond };
    }

    it('goes back to the saved order when both fail, and refetches only after the last', async () => {
      const invalidate = jest.spyOn(mockQueryClient, 'invalidateQueries');
      const two = startTwo();
      await flush();
      expect(order()).toEqual(['s3@0', 's2@1', 's1@2']);

      two.saveFirst.reject(failed());
      await two.savingFirst;
      await flush();
      expect(order()).toEqual(['s3@0', 's2@1', 's1@2']);
      expect(invalidate).not.toHaveBeenCalled();

      two.saveSecond.reject(failed());
      await two.savingSecond;
      expect(order()).toEqual(['s1@0', 's2@1', 's3@2']);
      expect(invalidate).toHaveBeenCalledTimes(1);
    });

    it('keeps the first order when it saved and the second failed', async () => {
      const two = startTwo();
      await flush();
      two.saveFirst.resolve();
      await two.savingFirst;
      await flush();

      two.saveSecond.reject(failed());
      await two.savingSecond;
      expect(order()).toEqual(['s2@0', 's1@1', 's3@2']);
    });

    it('refetches only after the last when both save', async () => {
      const invalidate = jest.spyOn(mockQueryClient, 'invalidateQueries');
      const two = startTwo();
      await flush();
      two.saveFirst.resolve();
      await two.savingFirst;
      await flush();
      expect(invalidate).not.toHaveBeenCalled();

      two.saveSecond.resolve();
      await two.savingSecond;
      expect(invalidate).toHaveBeenCalledTimes(1);
    });
  });

  describe('with three orders queued', () => {
    const orders = [
      { period: 'morning' as const, stepIds: ['s2', 's1', 's3'] },
      { period: 'morning' as const, stepIds: ['s3', 's2', 's1'] },
      { period: 'morning' as const, stepIds: ['s1', 's3', 's2'] },
    ];

    function startThree() {
      mockQueryClient.setQueryData(['profile'], { id: 'A' });
      mockQueryClient.setQueryData(['routineSteps'], [step('s1', 0), step('s2', 1), step('s3', 2)]);
      const saves = orders.map(() => deferred<void>());
      for (const save of saves) {
        mockReorder.mockReturnValueOnce(save.promise);
      }
      const saving = orders.map((variables) =>
        start(moveOptions(), variables).catch(() => undefined),
      );
      return { saves, saving };
    }

    async function settle(three: ReturnType<typeof startThree>, outcomes: ('saved' | 'failed')[]) {
      await flush();
      for (const [index, outcome] of outcomes.entries()) {
        if (outcome === 'saved') {
          three.saves[index].resolve();
        } else {
          three.saves[index].reject(new Error('Network request failed'));
        }
        await three.saving[index];
        await flush();
      }
    }

    it('goes back to the saved order when all three fail', async () => {
      await settle(startThree(), ['failed', 'failed', 'failed']);
      expect(order()).toEqual(['s1@0', 's2@1', 's3@2']);
    });

    it('ends on the middle order when only it saved', async () => {
      await settle(startThree(), ['failed', 'saved', 'failed']);
      expect(order()).toEqual(['s3@0', 's2@1', 's1@2']);
    });
  });

  it('puts the ritual back in order when a removal fails and the order queued behind it fails too', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['routineSteps'], [step('s1', 0), step('s2', 1), step('s3', 2)]);
    const remove = deferred<void>();
    const save = deferred<void>();
    mockDelete.mockReturnValue(remove.promise);
    mockReorder.mockReturnValue(save.promise);
    // s2 was swiped away, so the dragged order leaves it out.
    const removing = start(removeOptions(), 's2').catch(() => undefined);
    const saving = start(moveOptions(), {
      period: 'morning' as const,
      stepIds: ['s3', 's1'],
    }).catch(() => undefined);
    await flush();

    remove.reject(new Error('Network request failed'));
    await removing;
    await flush();
    save.reject(new Error('Network request failed'));
    await saving;
    expect(order()).toEqual(['s1@0', 's2@1', 's3@2']);
  });

  it('still refetches when an order from before a logout fails after logging back in', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['routineSteps'], stepsA);
    const save = deferred<void>();
    mockReorder.mockReturnValue(save.promise);
    const saving = start(moveOptions(), swap).catch(() => undefined);
    await flush();
    mockQueryClient.clear();
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['routineSteps'], stepsA);
    const invalidate = jest.spyOn(mockQueryClient, 'invalidateQueries');

    save.reject(new Error('Network request failed'));
    await saving;
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['routineSteps'] });
  });

  it('refetches when an order from before a logout saves after logging back in', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['routineSteps'], stepsA);
    const save = deferred<void>();
    mockReorder.mockReturnValue(save.promise);
    const saving = start(moveOptions(), swap);
    await flush();
    mockQueryClient.clear();
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['routineSteps'], stepsA);
    const invalidate = jest.spyOn(mockQueryClient, 'invalidateQueries');

    save.resolve();
    await saving;
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['routineSteps'], exact: true });
  });

  it('keeps the reloaded order when orders from before and after a logout both fail', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['routineSteps'], [step('s1', 0), step('s2', 1), step('s3', 2)]);
    const oldSave = deferred<void>();
    const newSave = deferred<void>();
    mockReorder.mockReturnValueOnce(oldSave.promise).mockReturnValueOnce(newSave.promise);
    const savingOld = start(moveOptions(), {
      period: 'morning' as const,
      stepIds: ['s2', 's1', 's3'],
    }).catch(() => undefined);
    await flush();
    mockQueryClient.clear();
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    // Another phone put s3 first while this one was logged out.
    mockQueryClient.setQueryData(['routineSteps'], [step('s3', 0), step('s1', 1), step('s2', 2)]);
    const savingNew = start(moveOptions(), {
      period: 'morning' as const,
      stepIds: ['s1', 's3', 's2'],
    }).catch(() => undefined);
    await flush();

    oldSave.reject(new Error('Network request failed'));
    await savingOld;
    await flush();
    newSave.reject(new Error('Network request failed'));
    await savingNew;
    expect(order()).toEqual(['s3@0', 's1@1', 's2@2']);
  });

  it("keeps the other ritual's steps while one ritual's order saves and after it fails", async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    const evening = { ...step('e1', 0), period: 'evening' as const };
    mockQueryClient.setQueryData(['routineSteps'], [step('s1', 0), evening, step('s2', 1)]);
    const save = deferred<void>();
    mockReorder.mockReturnValue(save.promise);
    const saving = start(moveOptions(), swap).catch(() => undefined);
    await flush();
    expect(order()).toEqual(['e1@0', 's2@0', 's1@1']);

    save.reject(new Error('Network request failed'));
    await saving;
    expect(order()).toEqual(['e1@0', 's1@0', 's2@1']);
  });

  it('puts steps sharing a position in the order they were added, like the server', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    const s1 = { ...step('s1', 0), createdAt: '2026-11-01T09:00:00+00:00' };
    const s2 = { ...step('s2', 1), createdAt: '2026-11-01T08:00:00+00:00' };
    mockQueryClient.setQueryData(['routineSteps'], [s1, s2, step('s3', 2)]);
    mockReorder.mockReturnValue(new Promise(() => undefined));
    // s2 is hidden while its Undo shows, so the drag leaves it out.
    void start(moveOptions(), { period: 'morning' as const, stepIds: ['s3', 's1'] });
    await flush();
    expect(order()).toEqual(['s3@0', 's2@1', 's1@1']);
  });

  it('keeps the shown order when an edit saves during an order and a later order fails', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['routineSteps'], [step('s1', 0), step('s2', 1), step('s3', 2)]);
    const firstSave = deferred<void>();
    const secondSave = deferred<void>();
    mockReorder.mockReturnValueOnce(firstSave.promise).mockReturnValueOnce(secondSave.promise);
    const savingFirst = start(moveOptions(), {
      period: 'morning' as const,
      stepIds: ['s2', 's1', 's3'],
    });
    await flush();
    // The edited row was read before the order saved, so it still has its old position.
    mockUpdate.mockResolvedValue({ ...step('s1', 0), durationSeconds: 90 });
    await start(updateOptions(), {
      id: 's1',
      input: {
        productId: 'product-s1',
        periods: ['morning'],
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        durationSeconds: 90,
        waitMinutes: null,
      },
    });
    firstSave.resolve();
    await savingFirst;
    await flush();

    const savingSecond = start(moveOptions(), {
      period: 'morning' as const,
      stepIds: ['s3', 's2', 's1'],
    }).catch(() => undefined);
    await flush();
    secondSave.reject(new Error('Network request failed'));
    await savingSecond;
    expect(order()).toEqual(['s2@0', 's1@1', 's3@2']);
  });

  it('never brings back a step removed while the order waited', async () => {
    mockQueryClient.setQueryData(['profile'], { id: 'A' });
    mockQueryClient.setQueryData(['routineSteps'], [step('s1', 0), step('s2', 1), step('s3', 2)]);
    const remove = deferred<void>();
    const save = deferred<void>();
    mockDelete.mockReturnValue(remove.promise);
    mockReorder.mockReturnValue(save.promise);
    const removing = start(removeOptions(), 's3');
    const saving = start(moveOptions(), {
      period: 'morning' as const,
      stepIds: ['s2', 's1', 's3'],
    }).catch(() => undefined);
    await flush();

    remove.resolve();
    await removing;
    await flush();
    save.reject(new Error('Network request failed'));
    await saving;
    expect(order()).toEqual(['s1@0', 's2@1']);
  });
});

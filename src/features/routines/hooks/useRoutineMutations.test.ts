import {
  MutationObserver,
  QueryClient,
  type MutationObserverOptions,
  type UseMutationResult,
} from '@tanstack/react-query';

import { useMoveRoutineStep } from '@/features/routines/hooks/useRoutineMutations';
import { reorderRoutineSteps } from '@/features/routines/services/routineService';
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
const moveOptions = useMoveRoutineStep;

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
});

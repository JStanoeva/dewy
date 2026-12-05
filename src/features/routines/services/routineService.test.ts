import type { RoutineStepInput } from '@/features/routines/schemas/routineStepSchema';
import {
  addRoutineSteps,
  createStepConflict,
  getRoutineStep,
  listRoutineSteps,
  listWeekdayHistory,
  updateRoutineStep,
} from '@/features/routines/services/routineService';
import type { RoutineStep } from '@/features/routines/types';

const mockFrom = jest.fn();
const mockSelect = jest.fn();
const mockOrder = jest.fn();
const mockLimit = jest.fn();
const mockRpc = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
    rpc: (name: string, args: unknown) => mockRpc(name, args),
  },
}));

// Answers from().select().order().limit() with the given result.
function answerWith(result: { data: unknown; error: unknown }) {
  mockLimit.mockResolvedValue(result);
  mockOrder.mockReturnValue({ limit: mockLimit });
  mockSelect.mockReturnValue({ order: mockOrder });
  mockFrom.mockReturnValue({ select: mockSelect });
}

// As the database sends them: newest first.
const rows = [
  { effective_from: '2026-11-25', weekdays: [] },
  { effective_from: '2026-11-20', weekdays: [1, 2, 3, 4, 5, 6, 7] },
  { effective_from: '2026-11-01', weekdays: [1, 3, 5] },
];

beforeEach(() => {
  mockFrom.mockReset();
  mockSelect.mockReset();
  mockOrder.mockReset();
  mockLimit.mockReset();
  mockRpc.mockReset();
});

describe('listWeekdayHistory', () => {
  it('reads the history newest first, capped at 1000 rows', async () => {
    answerWith({ data: rows, error: null });
    await listWeekdayHistory();
    expect(mockFrom).toHaveBeenCalledTimes(1);
    expect(mockFrom).toHaveBeenCalledWith('routine_weekday_history');
    expect(mockSelect).toHaveBeenCalledWith('effective_from, weekdays');
    expect(mockOrder).toHaveBeenCalledWith('effective_from', { ascending: false });
    expect(mockLimit).toHaveBeenCalledWith(1000);
  });

  it('returns the history oldest first', async () => {
    answerWith({ data: rows, error: null });
    await expect(listWeekdayHistory()).resolves.toEqual([
      { effectiveFrom: '2026-11-01', weekdays: [1, 3, 5] },
      { effectiveFrom: '2026-11-20', weekdays: [1, 2, 3, 4, 5, 6, 7] },
      { effectiveFrom: '2026-11-25', weekdays: [] },
    ]);
  });

  it('keeps a row without weekdays, which means no steps from that date on', async () => {
    answerWith({ data: [{ effective_from: '2026-11-24', weekdays: [] }], error: null });
    await expect(listWeekdayHistory()).resolves.toEqual([
      { effectiveFrom: '2026-11-24', weekdays: [] },
    ]);
  });

  it('returns an empty list before the first step', async () => {
    answerWith({ data: [], error: null });
    await expect(listWeekdayHistory()).resolves.toEqual([]);
  });

  it('throws the error when the read fails', async () => {
    const error = { message: 'permission denied for table routine_weekday_history', code: '42501' };
    answerWith({ data: null, error });
    await expect(listWeekdayHistory()).rejects.toBe(error);
  });

  it('rejects a weekday above 7', async () => {
    answerWith({ data: [{ effective_from: '2026-11-24', weekdays: [1, 8] }], error: null });
    await expect(listWeekdayHistory()).rejects.toThrow();
  });

  it('rejects a weekday below 1', async () => {
    answerWith({ data: [{ effective_from: '2026-11-24', weekdays: [0, 3] }], error: null });
    await expect(listWeekdayHistory()).rejects.toThrow();
  });

  it('rejects a row with an impossible date', async () => {
    answerWith({ data: [{ effective_from: '2026-02-30', weekdays: [1] }], error: null });
    await expect(listWeekdayHistory()).rejects.toThrow();
  });
});

const stepRow = {
  id: 's1',
  product_id: 'p1',
  period: 'evening',
  position: 2,
  weekdays: [1, 3, 5],
  duration_seconds: 45,
  wait_minutes: 20,
  created_at: '2026-11-20T19:00:00+00:00',
  product: {
    name: 'Night Serum',
    brand: 'Mellow Lab',
    category: 'serum',
    packaging: 'dropper',
    photo_path: 'u1/p1.jpg',
    actives: ['retinoid', 'acids'],
  },
};

const step: RoutineStep = {
  id: 's1',
  productId: 'p1',
  period: 'evening',
  position: 2,
  weekdays: [1, 3, 5],
  durationSeconds: 45,
  waitMinutes: 20,
  createdAt: '2026-11-20T19:00:00+00:00',
  product: {
    name: 'Night Serum',
    brand: 'Mellow Lab',
    category: 'serum',
    packaging: 'dropper',
    photoPath: 'u1/p1.jpg',
    actives: ['retinoid', 'acids'],
  },
};

const bareStepRow = {
  ...stepRow,
  id: 's2',
  product_id: 'p2',
  period: 'morning',
  position: 0,
  weekdays: [7],
  duration_seconds: 60,
  wait_minutes: null,
  product: {
    name: 'Gel Cleanser',
    brand: null,
    category: 'cleanser',
    packaging: 'pump',
    photo_path: null,
    actives: [],
  },
};

const bareStep: RoutineStep = {
  ...step,
  id: 's2',
  productId: 'p2',
  period: 'morning',
  position: 0,
  weekdays: [7],
  durationSeconds: 60,
  waitMinutes: null,
  product: {
    name: 'Gel Cleanser',
    brand: null,
    category: 'cleanser',
    packaging: 'pump',
    photoPath: null,
    actives: [],
  },
};

// Answers from().select().order().order().order() with the given result.
function answerListWith(result: { data: unknown; error: unknown }) {
  const chain = { order: (column: string) => mockOrder(column) };
  mockOrder.mockReturnValueOnce(chain).mockReturnValueOnce(chain).mockResolvedValueOnce(result);
  mockFrom.mockReturnValue({ select: () => chain });
}

// Answers from().select().eq().maybeSingle() and records the filter.
function answerGetWith(result: { data: unknown; error: unknown }) {
  const calls: { filter?: [string, string] } = {};
  mockFrom.mockReturnValue({
    select: () => ({
      eq: (column: string, value: string) => {
        calls.filter = [column, value];
        return { maybeSingle: () => Promise.resolve(result) };
      },
    }),
  });
  return calls;
}

// Answers from().update().eq().select().maybeSingle() and records the values and filter.
function answerUpdateWith(result: { data: unknown; error: unknown }) {
  const calls: { values?: object; filter?: [string, string] } = {};
  mockFrom.mockReturnValue({
    update: (values: object) => {
      calls.values = values;
      return {
        eq: (column: string, value: string) => {
          calls.filter = [column, value];
          return { select: () => ({ maybeSingle: () => Promise.resolve(result) }) };
        },
      };
    },
  });
  return calls;
}

const stepInput: RoutineStepInput = {
  productId: 'p1',
  periods: ['evening'],
  weekdays: [2, 4],
  durationSeconds: 90,
  waitMinutes: null,
};

describe('listRoutineSteps', () => {
  it('maps every column of each row to the step', async () => {
    answerListWith({ data: [bareStepRow, stepRow], error: null });
    await expect(listRoutineSteps()).resolves.toEqual([bareStep, step]);
  });

  it('orders by position, then by save time and id for a stable tie', async () => {
    answerListWith({ data: [], error: null });
    await listRoutineSteps();
    expect(mockFrom).toHaveBeenCalledWith('routine_steps');
    expect(mockOrder.mock.calls).toEqual([['position'], ['created_at'], ['id']]);
  });

  it('returns an empty list when there are no steps', async () => {
    answerListWith({ data: [], error: null });
    await expect(listRoutineSteps()).resolves.toEqual([]);
  });

  it('throws the error when the read fails', async () => {
    const error = { message: 'permission denied for table routine_steps', code: '42501' };
    answerListWith({ data: null, error });
    await expect(listRoutineSteps()).rejects.toBe(error);
  });

  it.each([
    ['no weekdays', { ...stepRow, weekdays: [] }],
    ['a weekday above 7', { ...stepRow, weekdays: [1, 8] }],
    ['an unknown ritual', { ...stepRow, period: 'noon' }],
    ['an unknown category', { ...stepRow, product: { ...stepRow.product, category: 'oil' } }],
    ['an unknown packaging', { ...stepRow, product: { ...stepRow.product, packaging: 'stick' } }],
    [
      'an unknown active',
      { ...stepRow, product: { ...stepRow.product, actives: ['niacinamide'] } },
    ],
    ['no product', { ...stepRow, product: null }],
  ])('rejects a step with %s', async (_label, badRow) => {
    answerListWith({ data: [stepRow, badRow], error: null });
    await expect(listRoutineSteps()).rejects.toThrow();
  });
});

describe('getRoutineStep', () => {
  it('reads the step by its id and maps it', async () => {
    const calls = answerGetWith({ data: stepRow, error: null });
    await expect(getRoutineStep('s1')).resolves.toEqual(step);
    expect(calls.filter).toEqual(['id', 's1']);
  });

  it('returns null when the step is gone', async () => {
    answerGetWith({ data: null, error: null });
    await expect(getRoutineStep('s1')).resolves.toBeNull();
  });

  it('throws the error when the read fails', async () => {
    const error = { message: 'Network request failed' };
    answerGetWith({ data: null, error });
    await expect(getRoutineStep('s1')).rejects.toBe(error);
  });

  it('rejects a malformed row', async () => {
    answerGetWith({ data: { ...stepRow, weekdays: [] }, error: null });
    await expect(getRoutineStep('s1')).rejects.toThrow();
  });
});

describe('updateRoutineStep', () => {
  it('sends only the days, time and wait, and returns the saved step', async () => {
    const calls = answerUpdateWith({
      data: { ...stepRow, weekdays: [2, 4], duration_seconds: 90, wait_minutes: null },
      error: null,
    });
    const saved = await updateRoutineStep('s1', stepInput);
    // The request body is JSON, so a null wait must survive it to clear the old wait.
    expect(JSON.parse(JSON.stringify(calls.values))).toEqual({
      weekdays: [2, 4],
      duration_seconds: 90,
      wait_minutes: null,
    });
    expect(calls.filter).toEqual(['id', 's1']);
    expect(saved).toEqual({ ...step, weekdays: [2, 4], durationSeconds: 90, waitMinutes: null });
  });

  it('returns null when the step is gone', async () => {
    answerUpdateWith({ data: null, error: null });
    await expect(updateRoutineStep('s1', stepInput)).resolves.toBeNull();
  });

  it('throws the error when the save fails', async () => {
    const error = { message: 'violates check constraint', code: '23514' };
    answerUpdateWith({ data: null, error });
    await expect(updateRoutineStep('s1', stepInput)).rejects.toBe(error);
  });
});

describe('addRoutineSteps', () => {
  it('sends the step to each ticked ritual in one call', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    await addRoutineSteps({ ...stepInput, periods: ['morning', 'evening'], waitMinutes: 15 });
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledWith('add_routine_steps', {
      p_product_id: 'p1',
      p_periods: ['morning', 'evening'],
      p_weekdays: [2, 4],
      p_duration_seconds: 90,
      p_wait_minutes: 15,
    });
  });

  it('leaves the wait out when there is none, so the database default applies', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    await addRoutineSteps(stepInput);
    const [, args] = mockRpc.mock.calls[0];
    expect(JSON.parse(JSON.stringify(args))).not.toHaveProperty('p_wait_minutes');
  });

  it('throws the error when the save fails', async () => {
    const error = { message: 'duplicate key value', code: '23505' };
    mockRpc.mockResolvedValue({ data: null, error });
    await expect(addRoutineSteps(stepInput)).rejects.toBe(error);
  });
});

describe('createStepConflict', () => {
  it('reads a unique-key refusal as a product already in the ritual', () => {
    expect(createStepConflict({ code: '23505', message: 'duplicate key value' })).toBe('duplicate');
  });

  it('reads a foreign-key refusal as a deleted product', () => {
    expect(createStepConflict({ code: '23503', message: 'violates foreign key' })).toBe(
      'productGone',
    );
  });

  it('reads the code of an Error, as the client may throw one', () => {
    expect(createStepConflict(Object.assign(new Error('duplicate key'), { code: '23505' }))).toBe(
      'duplicate',
    );
  });

  it.each([
    ['another database code', { code: '23514' }],
    ['a numeric code', { code: 23505 }],
    ['an error without a code', new Error('Network request failed')],
    ['null', null],
    ['undefined', undefined],
    ['a bare code string', '23505'],
  ])('finds no conflict in %s', (_label, error) => {
    expect(createStepConflict(error)).toBeNull();
  });
});

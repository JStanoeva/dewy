import {
  isOutsideDayError,
  isStepGoneError,
  listCompletedStepIds,
} from '@/features/today/services/completionService';

const mockFrom = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: { from: (table: string) => mockFrom(table) },
}));

// Answers from().select().eq().not() with the given result and records the date filter.
function answerWith(result: { data: unknown; error: unknown }) {
  const calls: { filter?: [string, string] } = {};
  mockFrom.mockReturnValue({
    select: () => ({
      eq: (column: string, value: string) => {
        calls.filter = [column, value];
        return { not: () => Promise.resolve(result) };
      },
    }),
  });
  return calls;
}

beforeEach(() => {
  mockFrom.mockReset();
});

describe('listCompletedStepIds', () => {
  it('returns the ids of the steps ticked on that ritual day', async () => {
    const calls = answerWith({
      data: [{ routine_step_id: 's1' }, { routine_step_id: 's3' }],
      error: null,
    });
    await expect(listCompletedStepIds('2026-11-29')).resolves.toEqual(['s1', 's3']);
    expect(mockFrom).toHaveBeenCalledWith('routine_completions');
    expect(calls.filter).toEqual(['local_date', '2026-11-29']);
  });

  it('returns an empty list when nothing is ticked', async () => {
    answerWith({ data: [], error: null });
    await expect(listCompletedStepIds('2026-11-29')).resolves.toEqual([]);
  });

  it('throws the error when the read fails', async () => {
    const error = { message: 'Network request failed' };
    answerWith({ data: null, error });
    await expect(listCompletedStepIds('2026-11-29')).rejects.toBe(error);
  });

  it('rejects a tick without a step', async () => {
    answerWith({ data: [{ routine_step_id: null }], error: null });
    await expect(listCompletedStepIds('2026-11-29')).rejects.toThrow();
  });
});

describe('isStepGoneError', () => {
  it('spots a foreign-key refusal, as when the step was removed on another phone', () => {
    expect(isStepGoneError({ code: '23503', message: 'violates foreign key constraint' })).toBe(
      true,
    );
  });

  it('reads the code of an Error, as the client may throw one', () => {
    expect(
      isStepGoneError(Object.assign(new Error('violates foreign key'), { code: '23503' })),
    ).toBe(true);
  });

  it.each([
    ['an outside-day refusal', { code: '42501' }],
    ['another database code', { code: '23505' }],
    ['a numeric code', { code: 23503 }],
    ['an error without a code', new Error('Network request failed')],
    ['null', null],
    ['undefined', undefined],
    ['a bare code string', '23503'],
  ])('is false for %s', (_label, error) => {
    expect(isStepGoneError(error)).toBe(false);
  });
});

describe('isOutsideDayError', () => {
  it('spots a tick refused for a day too far from today, e.g. a wrong phone clock', () => {
    expect(
      isOutsideDayError({ code: '42501', message: 'new row violates row-level security policy' }),
    ).toBe(true);
  });

  it('reads the code of an Error, as the client may throw one', () => {
    expect(
      isOutsideDayError(Object.assign(new Error('row-level security'), { code: '42501' })),
    ).toBe(true);
  });

  it.each([
    ['a step-gone refusal', { code: '23503' }],
    ['another database code', { code: '23505' }],
    ['a numeric code', { code: 42501 }],
    ['an error without a code', new Error('Network request failed')],
    ['null', null],
    ['undefined', undefined],
    ['a bare code string', '42501'],
  ])('is false for %s', (_label, error) => {
    expect(isOutsideDayError(error)).toBe(false);
  });
});

import { listWeekdayHistory } from '@/features/routines/services/routineService';

const mockFrom = jest.fn();
const mockSelect = jest.fn();
const mockOrder = jest.fn();
const mockLimit = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: { from: (table: string) => mockFrom(table) },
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

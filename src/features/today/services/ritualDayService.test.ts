import { listRitualDays } from '@/features/today/services/ritualDayService';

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
  { local_date: '2026-11-29', period: 'evening' },
  { local_date: '2026-11-29', period: 'morning' },
  { local_date: '2026-11-27', period: 'morning' },
];

beforeEach(() => {
  mockFrom.mockReset();
  mockSelect.mockReset();
  mockOrder.mockReset();
  mockLimit.mockReset();
});

describe('listRitualDays', () => {
  it('reads the stamps newest first, capped at 1000 rows', async () => {
    answerWith({ data: rows, error: null });
    await listRitualDays();
    expect(mockFrom).toHaveBeenCalledTimes(1);
    expect(mockFrom).toHaveBeenCalledWith('ritual_days');
    expect(mockSelect).toHaveBeenCalledWith('local_date, period');
    expect(mockOrder).toHaveBeenCalledWith('local_date', { ascending: false });
    expect(mockLimit).toHaveBeenCalledWith(1000);
  });

  it('maps the rows to stamps, keeping the newest first', async () => {
    answerWith({ data: rows, error: null });
    await expect(listRitualDays()).resolves.toEqual([
      { localDate: '2026-11-29', period: 'evening' },
      { localDate: '2026-11-29', period: 'morning' },
      { localDate: '2026-11-27', period: 'morning' },
    ]);
  });

  it('returns an empty list when there are no stamps', async () => {
    answerWith({ data: [], error: null });
    await expect(listRitualDays()).resolves.toEqual([]);
  });

  it('throws the error when the read fails', async () => {
    const error = { message: 'permission denied for table ritual_days', code: '42501' };
    answerWith({ data: null, error });
    await expect(listRitualDays()).rejects.toBe(error);
  });

  it('rejects a row with an unknown ritual', async () => {
    answerWith({ data: [...rows, { local_date: '2026-11-26', period: 'noon' }], error: null });
    await expect(listRitualDays()).rejects.toThrow();
  });

  it('rejects a row with an impossible date', async () => {
    answerWith({ data: [...rows, { local_date: '2026-02-30', period: 'morning' }], error: null });
    await expect(listRitualDays()).rejects.toThrow();
  });
});

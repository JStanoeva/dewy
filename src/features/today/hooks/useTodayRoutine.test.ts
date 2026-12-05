import { toggleStep } from '@/features/today/hooks/useTodayRoutine';
import { completeStep, uncompleteStep } from '@/features/today/services/completionService';
import { clearRitualDone } from '@/features/today/services/ritualDayService';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/reminders/hooks/useRunningLowCheck', () => ({
  useRunningLowCheck: jest.fn(),
}));
jest.mock('@/features/routines/hooks/useRoutineSteps', () => ({
  useRoutineSteps: jest.fn(),
}));
jest.mock('@/features/today/services/completionService', () => ({
  completeStep: jest.fn(),
  isOutsideDayError: jest.fn(),
  isStepGoneError: jest.fn(),
  listCompletedStepIds: jest.fn(),
  uncompleteStep: jest.fn(),
}));
jest.mock('@/features/today/services/ritualDayService', () => ({
  clearRitualDone: jest.fn(),
  listDonePeriods: jest.fn(),
  markRitualDone: jest.fn(),
}));

const mockCompleteStep = jest.mocked(completeStep);
const mockUncompleteStep = jest.mocked(uncompleteStep);
const mockClearRitualDone = jest.mocked(clearRitualDone);

const day = '2026-11-17';
const tick = { stepId: 'step-1', localDate: day, wasDone: false };
const untick = { stepId: 'step-1', localDate: day, wasDone: true };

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

beforeEach(() => {
  mockCompleteStep.mockReset().mockResolvedValue(undefined);
  mockUncompleteStep.mockReset().mockResolvedValue(undefined);
  mockClearRitualDone.mockReset().mockResolvedValue(undefined);
});

describe('toggleStep', () => {
  it("saves a tick for the step's day and leaves the stamp alone", async () => {
    await expect(toggleStep('morning', tick)).resolves.toBeUndefined();
    expect(mockCompleteStep).toHaveBeenCalledTimes(1);
    expect(mockCompleteStep).toHaveBeenCalledWith('step-1', day);
    expect(mockClearRitualDone).not.toHaveBeenCalled();
    expect(mockUncompleteStep).not.toHaveBeenCalled();
  });

  it("clears the ritual's stamp for that day, then deletes the tick", async () => {
    await expect(toggleStep('evening', untick)).resolves.toBeUndefined();
    expect(mockClearRitualDone).toHaveBeenCalledTimes(1);
    expect(mockClearRitualDone).toHaveBeenCalledWith(day, 'evening');
    expect(mockUncompleteStep).toHaveBeenCalledTimes(1);
    expect(mockUncompleteStep).toHaveBeenCalledWith('step-1', day);
    expect(mockCompleteStep).not.toHaveBeenCalled();
  });

  it('waits for the stamp delete to finish before deleting the tick', async () => {
    const clearing = deferred<void>();
    mockClearRitualDone.mockReturnValue(clearing.promise);
    const toggling = toggleStep('morning', untick);
    await flush();
    expect(mockClearRitualDone).toHaveBeenCalledWith(day, 'morning');
    expect(mockUncompleteStep).not.toHaveBeenCalled();
    clearing.resolve();
    await toggling;
    expect(mockUncompleteStep).toHaveBeenCalledWith('step-1', day);
  });

  it('keeps the tick when the stamp delete fails, and passes the error on', async () => {
    const error = { message: 'The request timed out.', code: 'timeout' };
    mockClearRitualDone.mockRejectedValue(error);
    await expect(toggleStep('morning', untick)).rejects.toBe(error);
    expect(mockUncompleteStep).not.toHaveBeenCalled();
  });

  it('passes the error on when the tick delete fails after the stamp was cleared', async () => {
    const error = { message: 'permission denied for table routine_completions', code: '42501' };
    mockUncompleteStep.mockRejectedValue(error);
    await expect(toggleStep('morning', untick)).rejects.toBe(error);
    expect(mockClearRitualDone).toHaveBeenCalledTimes(1);
  });

  it('passes the error on unchanged when a tick fails to save', async () => {
    const error = { message: 'insert violates foreign key constraint', code: '23503' };
    mockCompleteStep.mockRejectedValue(error);
    await expect(toggleStep('morning', tick)).rejects.toBe(error);
    expect(mockClearRitualDone).not.toHaveBeenCalled();
  });
});

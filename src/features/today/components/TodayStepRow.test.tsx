import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import type { RoutineStep } from '@/features/routines/types';
import { TodayStepRow } from '@/features/today/components/TodayStepRow';
import { useToggleCompletion } from '@/features/today/hooks/useTodayRoutine';
import type { TodayStep } from '@/features/today/utils/buildTodayRoutine';

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning }) };
});
const mockWithSequence = jest.fn((...steps: number[]) => steps[steps.length - 1]);
// Reanimated's own mock loads the native worklets module without its Jest resolver, so stub what the row uses.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (initial: number) => {
      let value = initial;
      return {
        get: () => value,
        set: (next: number) => {
          value = next;
        },
      };
    },
    useAnimatedStyle: <T,>(style: () => T) => style(),
    withSequence: (...steps: number[]) => mockWithSequence(...steps),
    withTiming: (toValue: number) => toValue,
  };
});
jest.mock('@/features/today/hooks/useTodayRoutine', () => ({ useToggleCompletion: jest.fn() }));
// Only drawn for a step with a photo; mocked so the Supabase client never loads.
jest.mock('@/features/products/components/ProductPhoto', () => ({ ProductPhoto: () => null }));

const mockUseToggleCompletion = jest.mocked(useToggleCompletion);
const toggle = jest.fn<boolean, [string]>();
const localDate = '2026-12-05';
const stepName = 'Step 2, Treat, Glow Serum, 1 min';

function todayStep(done: boolean): TodayStep {
  const step: RoutineStep = {
    id: 'step-1',
    productId: 'product-1',
    period: 'evening',
    position: 2,
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    durationSeconds: 60,
    waitMinutes: null,
    createdAt: '2026-11-01T09:00:00+00:00',
    product: {
      name: 'Glow Serum',
      brand: null,
      category: 'serum',
      packaging: 'dropper',
      photoPath: null,
      actives: [],
    },
  };
  return { step, number: 2, done };
}

beforeEach(() => {
  mockWithSequence.mockClear();
  toggle.mockReset();
  toggle.mockReturnValue(true);
  mockUseToggleCompletion.mockReset();
  mockUseToggleCompletion.mockReturnValue(toggle);
});

describe('TodayStepRow', () => {
  it('shows the step as a checkbox named after its number, kind, product and time', async () => {
    await render(
      <TodayStepRow item={todayStep(false)} localDate={localDate} onOpenProduct={jest.fn()} />,
    );

    expect(screen.getByRole('checkbox', { name: stepName })).not.toBeChecked();
    expect(screen.getByText('Glow Serum')).toBeOnTheScreen();
  });

  it('shows a ticked step as checked', async () => {
    await render(
      <TodayStepRow item={todayStep(true)} localDate={localDate} onOpenProduct={jest.fn()} />,
    );

    expect(screen.getByRole('checkbox', { name: stepName })).toBeChecked();
    expect(mockWithSequence).not.toHaveBeenCalled();
  });

  it('pops the check after its own accepted tick', async () => {
    const user = userEvent.setup();
    const { rerender } = await render(
      <TodayStepRow item={todayStep(false)} localDate={localDate} onOpenProduct={jest.fn()} />,
    );

    await user.press(screen.getByRole('checkbox', { name: stepName }));
    await rerender(
      <TodayStepRow item={todayStep(true)} localDate={localDate} onOpenProduct={jest.fn()} />,
    );

    expect(mockWithSequence).toHaveBeenCalledTimes(1);
  });

  it('does not pop when a refetch ticks the step', async () => {
    const { rerender } = await render(
      <TodayStepRow item={todayStep(false)} localDate={localDate} onOpenProduct={jest.fn()} />,
    );

    await rerender(
      <TodayStepRow item={todayStep(true)} localDate={localDate} onOpenProduct={jest.fn()} />,
    );

    expect(mockWithSequence).not.toHaveBeenCalled();
  });

  it('does not pop after a tick the hook refused', async () => {
    const user = userEvent.setup();
    toggle.mockReturnValue(false);
    const { rerender } = await render(
      <TodayStepRow item={todayStep(false)} localDate={localDate} onOpenProduct={jest.fn()} />,
    );

    await user.press(screen.getByRole('checkbox', { name: stepName }));
    await rerender(
      <TodayStepRow item={todayStep(true)} localDate={localDate} onOpenProduct={jest.fn()} />,
    );

    expect(mockWithSequence).not.toHaveBeenCalled();
  });

  it('toggles its own step for the shown day on press', async () => {
    const user = userEvent.setup();
    const onOpenProduct = jest.fn();
    await render(
      <TodayStepRow item={todayStep(false)} localDate={localDate} onOpenProduct={onOpenProduct} />,
    );

    await user.press(screen.getByRole('checkbox', { name: stepName }));

    expect(mockUseToggleCompletion).toHaveBeenCalledWith('step-1', 'evening', 'product-1');
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(toggle).toHaveBeenCalledWith(localDate);
    expect(onOpenProduct).not.toHaveBeenCalled();
  });

  it('opens the product on a long press instead of toggling', async () => {
    const user = userEvent.setup();
    const onOpenProduct = jest.fn();
    await render(
      <TodayStepRow item={todayStep(false)} localDate={localDate} onOpenProduct={onOpenProduct} />,
    );

    await user.longPress(screen.getByRole('checkbox', { name: stepName }));

    expect(onOpenProduct).toHaveBeenCalledTimes(1);
    expect(toggle).not.toHaveBeenCalled();
  });

  it('opens the product from the screen reader action', async () => {
    const onOpenProduct = jest.fn();
    await render(
      <TodayStepRow item={todayStep(false)} localDate={localDate} onOpenProduct={onOpenProduct} />,
    );

    await fireEvent(screen.getByRole('checkbox', { name: stepName }), 'accessibilityAction', {
      nativeEvent: { actionName: 'longpress' },
    });

    expect(onOpenProduct).toHaveBeenCalledTimes(1);
    expect(toggle).not.toHaveBeenCalled();
  });
});

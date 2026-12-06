import { act, render } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import type { ComponentProps, ReactNode } from 'react';
import { FlatList } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { TodayScreen } from '@/features/today/screens/TodayScreen';
import type { TodayRoutine, TodayStep } from '@/features/today/utils/buildTodayRoutine';
import type { Period } from '@/theme/period';

const mockSetRitualPeriod = jest.fn();
let mockRoutine: TodayRoutine | undefined;
let mockStepsFailed = false;
let mockLoadHiddenTips: () => Promise<string[] | null>;
const mockRenderedStepIds = new Set<string>();

jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn() }));

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return {
    useDewyTheme: () => ({
      palette: palettes.evening,
      paletteName: 'evening',
      clockPeriod: 'evening',
    }),
    useRitualPeriod: () => ({
      ritualPeriod: 'evening',
      ritualDate: '2026-12-06',
      setRitualPeriod: mockSetRitualPeriod,
    }),
  };
});
// Screen draws the system bars through native modules; only Today's own content is under test.
jest.mock('@/components/Screen', () => ({
  Screen: ({ children }: { children: ReactNode }) => children,
}));
// The rows and the arc load Reanimated and the Supabase client; a row only notes that it rendered.
jest.mock('@/features/today/components/TodayStepRow', () => ({
  TodayStepRow: ({ item }: { item: TodayStep }) => {
    mockRenderedStepIds.add(item.step.id);
    return null;
  },
}));
jest.mock('@/features/today/components/RitualProgressArc', () => ({
  RitualProgressArc: () => null,
}));
jest.mock('@/features/products/hooks/useProducts', () => ({
  useProducts: () => ({ data: undefined, isLoadingError: false, refetch: jest.fn() }),
}));
jest.mock('@/features/profile/hooks/useProfile', () => ({
  useProfile: () => ({ data: undefined, refetch: jest.fn() }),
}));
jest.mock('@/features/today/hooks/useTodayRoutine', () => ({
  useTodayRoutine: () => ({
    steps: { data: undefined, isLoadingError: mockStepsFailed, refetch: jest.fn() },
    completions: { data: undefined, isLoadingError: false, refetch: jest.fn() },
    routine: mockRoutine,
  }),
  useRitualStamps: jest.fn(),
}));
jest.mock('@/features/today/services/todayTipsService', () => ({
  loadHiddenTips: () => mockLoadHiddenTips(),
  saveHiddenTips: () => Promise.resolve(),
}));

type TodayProps = ComponentProps<typeof TodayScreen>;

const metrics = {
  frame: { x: 0, y: 0, width: 360, height: 760 },
  insets: { top: 24, left: 0, right: 0, bottom: 0 },
};
const navigation = { navigate: jest.fn(), setParams: jest.fn() };
// A ritual whose steps all fall on other days: loaded, without rows to draw.
const dayOff: TodayRoutine = {
  steps: [],
  tips: [],
  done: 0,
  total: 0,
  minutesLeft: 0,
  isComplete: false,
  ritualStepCount: 2,
};

function ritualOf(count: number): TodayRoutine {
  const steps = Array.from({ length: count }, (_, index): TodayStep => ({
    step: {
      id: `step-${index + 1}`,
      productId: `product-${index + 1}`,
      period: 'evening',
      position: index + 1,
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      durationSeconds: 60,
      waitMinutes: null,
      createdAt: '2026-11-01T09:00:00+00:00',
      product: {
        name: `Product ${index + 1}`,
        brand: null,
        category: 'serum',
        packaging: 'dropper',
        photoPath: null,
        actives: [],
      },
    },
    number: index + 1,
    done: false,
  }));
  return {
    steps,
    tips: [],
    done: 0,
    total: count,
    minutesLeft: count,
    isComplete: false,
    ritualStepCount: count,
  };
}

function Today({ period }: { period?: Period }) {
  const route = { key: 'TodayTab-1', name: 'TodayTab', params: period ? { period } : undefined };
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <TodayScreen
        navigation={navigation as unknown as TodayProps['navigation']}
        route={route as unknown as TodayProps['route']}
      />
    </SafeAreaProvider>
  );
}

const scrollToOffset = jest
  .spyOn(FlatList.prototype, 'scrollToOffset')
  .mockImplementation(() => {});

// Lets the tips' read and the two frames before the splash hides run.
async function settle() {
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRoutine = undefined;
  mockStepsFailed = false;
  mockLoadHiddenTips = () => Promise.resolve(null);
  mockRenderedStepIds.clear();
});

afterEach(() => {
  jest.useRealTimers();
});

afterAll(() => {
  scrollToOffset.mockRestore();
});

describe('TodayScreen', () => {
  it('opens a ritual nudge on its ritual from the top, then clears the request', async () => {
    await render(<Today period="morning" />);

    expect(mockSetRitualPeriod).toHaveBeenCalledWith('morning');
    expect(scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false });
    expect(navigation.setParams).toHaveBeenCalledWith({ period: undefined });
  });

  it('keeps the ritual and scroll as they are when Today opens without a request', async () => {
    await render(<Today />);

    expect(mockSetRitualPeriod).not.toHaveBeenCalled();
    expect(scrollToOffset).not.toHaveBeenCalled();
    expect(navigation.setParams).not.toHaveBeenCalled();
  });

  it('keeps the splash up while the ritual loads', async () => {
    await render(<Today />);
    await settle();

    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  });

  it("keeps the splash up until the tips' fold has been read", async () => {
    mockRoutine = dayOff;
    mockLoadHiddenTips = () => new Promise(() => {});
    await render(<Today />);
    await settle();

    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  });

  it("hides the splash once the ritual and the tips' fold are ready", async () => {
    mockRoutine = dayOff;
    await render(<Today />);
    await settle();

    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
  });

  it('draws a long ritual whole when it loads, so no row mounts later, during the fade', async () => {
    // Fake timers stop the list's later batches and this test's splash frames; afterEach drops them.
    jest.useFakeTimers();
    const { rerender } = await render(<Today />);
    mockRoutine = ritualOf(12);
    await rerender(<Today />);

    expect(mockRenderedStepIds.size).toBe(12);
  });

  it('hides the splash when the ritual fails to load, so its retry shows', async () => {
    mockStepsFailed = true;
    await render(<Today />);
    await settle();

    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
  });
});

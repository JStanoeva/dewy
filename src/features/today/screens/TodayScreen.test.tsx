import { render } from '@testing-library/react-native';
import type { ComponentProps, ReactNode } from 'react';
import { FlatList } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { TodayScreen } from '@/features/today/screens/TodayScreen';
import type { Period } from '@/theme/period';

const mockSetRitualPeriod = jest.fn();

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
// The rows and the arc load Reanimated and the Supabase client, and the list stays loading here.
jest.mock('@/features/today/components/TodayStepRow', () => ({ TodayStepRow: () => null }));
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
    steps: { data: undefined, isLoadingError: false, refetch: jest.fn() },
    completions: { data: undefined, isLoadingError: false, refetch: jest.fn() },
    routine: undefined,
  }),
  useRitualStamps: jest.fn(),
}));
jest.mock('@/features/today/services/todayTipsService', () => ({
  loadHiddenTips: () => Promise.resolve(null),
  saveHiddenTips: () => Promise.resolve(),
}));

type TodayProps = ComponentProps<typeof TodayScreen>;

const metrics = {
  frame: { x: 0, y: 0, width: 360, height: 760 },
  insets: { top: 24, left: 0, right: 0, bottom: 0 },
};
const navigation = { navigate: jest.fn(), setParams: jest.fn() };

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

beforeEach(() => {
  jest.clearAllMocks();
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
});

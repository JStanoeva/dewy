import { render, screen, userEvent } from '@testing-library/react-native';
import type { ComponentProps, ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ShelfScreen } from '@/features/products/screens/ShelfScreen';
import type { Product } from '@/features/products/types';
import { palettes } from '@/theme/palettes';

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning }) };
});
// Each icon reads as its name in its colour, so the tests can tell the (!) from a number.
jest.mock('@expo/vector-icons/Feather', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: ({ name, color }: { name: string; color: string }) =>
      createElement(Text, { style: { color } }, `icon ${name}`),
  };
});
// Screen draws the system bars through native modules; only the Shelf's own content is under test.
jest.mock('@/components/Screen', () => ({
  Screen: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('@/features/products/components/ProductCard', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ProductCard: ({ product }: { product: Product }) => createElement(Text, null, product.name),
  };
});
jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('@/features/products/hooks/useProducts', () => ({
  useProducts: () => ({ data: mockProducts, refetch: jest.fn() }),
  useProductUses: () => ({ data: {}, refetch: jest.fn(), isError: false, isFetching: false }),
}));
jest.mock('@/features/profile/hooks/useProfile', () => ({
  useProfile: () => ({ data: undefined }),
}));
jest.mock('@/features/routines/hooks/useRoutineSteps', () => ({
  useRoutineSteps: () => ({ data: [], refetch: jest.fn() }),
}));
jest.mock('@/hooks/useLocalToday', () => ({ useLocalToday: () => '2026-12-06' }));

type ShelfProps = ComponentProps<typeof ShelfScreen>;

function product(id: string, name: string, openedOn: string | null): Product {
  return {
    id,
    status: 'owned',
    name,
    brand: null,
    category: 'serum',
    packaging: 'dropper',
    photoPath: null,
    openedOn,
    paoMonths: openedOn ? 6 : null,
    actives: [],
    sizeMl: null,
    startFraction: 1,
    trackedFrom: '2026-11-01',
    notes: null,
    isFavorite: false,
    lowNotifiedAt: null,
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-11-01T10:00:00Z',
  };
}

const expired = product('p1', 'Old serum', '2026-01-01');
const fine = product('p2', 'New serum', null);
let mockProducts: Product[] = [];

const metrics = {
  frame: { x: 0, y: 0, width: 360, height: 760 },
  insets: { top: 24, left: 0, right: 0, bottom: 0 },
};

function Shelf() {
  const navigation = { navigate: jest.fn(), setParams: jest.fn() };
  const route = { key: 'Shelf-1', name: 'Shelf', params: undefined };
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <ShelfScreen
        navigation={navigation as unknown as ShelfProps['navigation']}
        route={route as unknown as ShelfProps['route']}
      />
    </SafeAreaProvider>
  );
}

function attentionCircle() {
  return screen.getByRole('togglebutton');
}

beforeEach(() => {
  mockProducts = [expired, fine];
});

describe('ShelfScreen', () => {
  it('shows a (!) in the Needs attention circle, while TalkBack still reads the count', async () => {
    await render(<Shelf />);

    expect(attentionCircle()).toHaveAccessibleName('1 product needs attention');
    expect(screen.getByText('icon alert-circle')).toHaveStyle({ color: palettes.morning.warning });
    expect(screen.queryByText('1')).not.toBeOnTheScreen();
  });

  it('turns the (!) to the page colour on the dark circle, and shows a tick once caught up', async () => {
    const user = userEvent.setup();
    await render(<Shelf />);

    await user.press(attentionCircle());
    expect(attentionCircle()).toHaveProp('accessibilityState', { checked: true });
    expect(screen.getByText('icon alert-circle')).toHaveStyle({
      color: palettes.morning.background,
    });
    expect(screen.queryByText('New serum')).not.toBeOnTheScreen();

    mockProducts = [fine];
    await screen.rerender(<Shelf />);
    expect(attentionCircle()).toHaveAccessibleName('No products need attention');
    expect(screen.getByText('icon check')).toBeOnTheScreen();
    expect(screen.queryByText('icon alert-circle')).not.toBeOnTheScreen();
    expect(screen.getByText('All caught up')).toBeOnTheScreen();
  });
});

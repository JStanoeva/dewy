import { render, screen } from '@testing-library/react-native';

import { ProductCard } from '@/features/products/components/ProductCard';
import type { Product } from '@/features/products/types';
import type { Language } from '@/i18n/language';
import { LanguageContext } from '@/i18n/useMessages';
import type { Period } from '@/theme/period';

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning }) };
});
// The tag's icons, drawn as words so a test can read them.
jest.mock('@/navigation/TabIcons', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SunIcon: () => <Text>sun</Text>, MoonIcon: () => <Text>moon</Text> };
});
// Only drawn for a product with a photo; mocked so the Supabase client never loads.
jest.mock('@/features/products/components/ProductPhoto', () => ({ ProductPhoto: () => null }));

const serum: Product = {
  id: 'product-1',
  status: 'owned',
  name: 'Glow Serum',
  brand: 'Sunny Drop',
  category: 'serum',
  packaging: 'dropper',
  photoPath: null,
  openedOn: '2026-11-19',
  paoMonths: 6,
  actives: [],
  sizeMl: 30,
  startFraction: 1,
  trackedFrom: '2026-11-19',
  notes: null,
  isFavorite: false,
  lowNotifiedAt: null,
  createdAt: '2026-11-19T09:00:00+00:00',
  updatedAt: '2026-11-19T09:00:00+00:00',
};

function renderCard(
  language: Language,
  routinePeriods: Period[],
  product: Partial<Product> = {},
  usesLeft: number | null = null,
) {
  return render(
    <LanguageContext.Provider
      value={{ language, pick: language, phoneLanguage: 'en', setLanguage: jest.fn() }}
    >
      <ProductCard
        product={{ ...serum, ...product }}
        routinePeriods={routinePeriods}
        usesLeft={usesLeft}
        lowThreshold={10}
        width={148}
        today="2026-12-19"
        onPress={jest.fn()}
      />
    </LanguageContext.Provider>,
  );
}

describe('ProductCard', () => {
  it.each<[Language, Period[], string[], string]>([
    ['en', ['morning'], ['sun'], 'in your morning routine'],
    ['en', ['evening'], ['moon'], 'in your evening routine'],
    ['en', ['evening', 'morning'], ['sun', 'moon'], 'in your morning and evening routines'],
    ['bg', ['morning'], ['sun'], 'в сутрешния ти ритуал'],
    ['bg', ['evening'], ['moon'], 'във вечерния ти ритуал'],
    ['bg', ['evening', 'morning'], ['sun', 'moon'], 'в сутрешния и вечерния ти ритуал'],
  ])('tags and reads out the rituals (%s, %j)', async (language, periods, icons, spoken) => {
    await renderCard(language, periods);

    const status = language === 'en' ? '5 months left' : 'Остават 5\u00A0месеца';
    expect(screen.queryAllByText(/^(sun|moon)$/).map((icon) => icon.props.children)).toEqual(icons);
    expect(
      screen.getByRole('button', { name: `Glow Serum, Sunny Drop, ${spoken}, ${status}` }),
    ).toBeOnTheScreen();
  });

  it('leaves the ritual out when the product is in none', async () => {
    await renderCard('en', []);

    expect(screen.queryByText(/^(sun|moon)$/)).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Glow Serum, Sunny Drop, 5 months left' }),
    ).toBeOnTheScreen();
  });

  it.each<[Language, string]>([
    ['en', 'Glow Serum, Sunny Drop, Saved 19 Nov'],
    ['bg', 'Glow Serum, Sunny Drop, Добавен на 19\u00A0ноември'],
  ])('says only when a wish was saved, with no tag (%s)', async (language, label) => {
    await renderCard(language, [], { status: 'wishlist', openedOn: null, paoMonths: null });

    expect(screen.queryByText(/^(Wish|В желани)$/)).toBeNull();
    expect(screen.getByRole('button', { name: label })).toBeOnTheScreen();
  });

  it('keeps the brand line when there is no brand', async () => {
    await renderCard('en', [], { brand: null });

    expect(screen.getByText(' ', { normalizer: (text) => text })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Glow Serum, 5 months left' })).toBeOnTheScreen();
  });

  it('reads a low product out without the ≈ sign', async () => {
    await renderCard('bg', ['evening'], {}, 3);

    expect(screen.getByText('Остават ≈\u00A03\u00A0употреби')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Glow Serum, Sunny Drop, във вечерния ти ритуал, Остават около 3 употреби',
      }),
    ).toBeOnTheScreen();
  });
});

import { render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { PackagingPicker } from '@/features/products/components/PackagingPicker';
import type { Language } from '@/i18n/language';
import { LanguageContext } from '@/i18n/useMessages';

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning, paletteName: 'morning' }) };
});

const labels: Record<Language, string[]> = {
  en: ['Dropper', 'Pump', 'Jar', 'Tube', 'Spray'],
  bg: ['Капкомер', 'Помпа', 'Бурканче', 'Тубичка', 'Спрей'],
};

describe('PackagingPicker', () => {
  it.each<[Language, number, string[]]>([
    ['en', 360, []],
    ['en', 320, labels.en],
    ['bg', 360, ['Капкомер', 'Бурканче', 'Тубичка']],
  ])(
    'shrinks names only where they can be too wide for a tile (%s, %idp)',
    async (language, width, shrunk) => {
      const window = { width, height: 760, scale: 3, fontScale: 1 };
      Dimensions.set({ window, screen: window });
      await render(
        <LanguageContext.Provider
          value={{ language, pick: language, phoneLanguage: 'en', setLanguage: jest.fn() }}
        >
          <PackagingPicker value={null} onChange={jest.fn()} />
        </LanguageContext.Provider>,
      );

      expect(
        labels[language].filter((label) => screen.getByText(label).props.adjustsFontSizeToFit),
      ).toEqual(shrunk);
    },
  );
});

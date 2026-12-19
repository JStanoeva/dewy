import { render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { RitualTiles } from '@/features/routines/components/RitualTiles';
import type { Language } from '@/i18n/language';
import { LanguageContext } from '@/i18n/useMessages';
import type { Period } from '@/theme/period';

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning }) };
});

const texts: Record<Language, string[]> = {
  en: ['Morning', 'Evening', 'Already in'],
  bg: ['Сутрин', 'Вечер', 'В ритуала'],
};

describe('RitualTiles', () => {
  it.each<[Language, number, number, Period[], string[]]>([
    ['en', 360, 1, [], ['Morning', 'Evening']],
    ['en', 360, 1, ['evening'], ['Morning']],
    ['en', 360, 1.3, [], []],
    ['en', 411, 1, [], []],
    ['bg', 360, 1, [], []],
    ['bg', 320, 1, [], ['Сутрин', 'Вечер']],
  ])('shrinks names only in narrow half rows (%s, %idp, %f, locked: %j)', async (...row) => {
    const [language, width, fontScale, locked, shrunk] = row;
    const window = { width, height: 760, scale: 3, fontScale };
    Dimensions.set({ window, screen: window });
    await render(
      <LanguageContext.Provider
        value={{ language, pick: language, phoneLanguage: 'en', setLanguage: jest.fn() }}
      >
        <RitualTiles ticked={[]} locked={locked} onToggle={jest.fn()} />
      </LanguageContext.Provider>,
    );

    expect(
      texts[language].filter((text) => screen.queryByText(text)?.props.adjustsFontSizeToFit),
    ).toEqual(shrunk);
  });
});

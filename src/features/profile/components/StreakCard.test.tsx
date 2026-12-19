import { render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { StreakCard } from '@/features/profile/components/StreakCard';
import type { StreakHistory } from '@/features/profile/hooks/useStreakHistory';
import type { Language } from '@/i18n/language';
import { LanguageContext } from '@/i18n/useMessages';

// 2026-12-19 is a Saturday.
jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return {
    useDewyTheme: () => ({ palette: palettes.morning }),
    useRitualPeriod: () => ({ ritualDate: '2026-12-19' }),
  };
});

const everyDay = [{ effectiveFrom: '2026-12-01', weekdays: [1, 2, 3, 4, 5, 6, 7] }];

const history: StreakHistory = {
  stamps: [
    { localDate: '2026-12-15', period: 'morning' },
    { localDate: '2026-12-15', period: 'evening' },
    { localDate: '2026-12-16', period: 'evening' },
    { localDate: '2026-12-18', period: 'morning' },
    { localDate: '2026-12-19', period: 'morning' },
  ],
  weekdayHistory: everyDay,
};

function renderCard(language: Language, props: Partial<Parameters<typeof StreakCard>[0]> = {}) {
  return render(
    <LanguageContext.Provider
      value={{ language, pick: language, phoneLanguage: 'en', setLanguage: jest.fn() }}
    >
      <StreakCard
        history={history}
        failed={false}
        retrying={false}
        onRetry={jest.fn()}
        {...props}
      />
    </LanguageContext.Provider>,
  );
}

describe('StreakCard', () => {
  it('reads the whole card out in English', async () => {
    await renderCard('en');

    expect(
      screen.getByLabelText(
        'Ritual streak: 2 days. Best: 2 days. Last 7 days: ' +
          'Sunday, nothing done; Monday, nothing done; Tuesday, morning and evening done; ' +
          'Wednesday, evening done; Thursday, nothing done; Friday, morning done; ' +
          'today, morning done, evening not yet.',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('2 days')).toBeOnTheScreen();
    expect(screen.getByText('Best: 2 days')).toBeOnTheScreen();
  });

  it('reads the whole card out in Bulgarian', async () => {
    await renderCard('bg');

    expect(
      screen.getByLabelText(
        'Серия: 2\u00A0дни. Рекорд: 2\u00A0дни. Ритуали през последните 7 дни: ' +
          'неделя, без ритуал; понеделник, без ритуал; ' +
          'вторник, готово сутринта и вечерта; сряда, готово вечерта; ' +
          'четвъртък, без ритуал; петък, готово сутринта; ' +
          'днес, готово сутринта, вечерта още не.',
        { normalizer: (text) => text },
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText('2 дни')).toBeOnTheScreen();
  });

  it('leaves the best run out until there is one', async () => {
    await renderCard('en', { history: { stamps: [], weekdayHistory: everyDay } });

    expect(
      screen.getByLabelText(/^Ritual streak: 0 days\. Last 7 days: .*today, nothing done yet\.$/),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/^Best/)).toBeNull();
  });

  it.each<[Language, number, number, string[]]>([
    ['en', 360, 1, []],
    ['en', 360, 1.3, ['Today']],
    ['en', 320, 1, ['Today']],
    ['bg', 360, 1.3, []],
  ])('shrinks only a "Today" too wide for its day (%s, %idp, %f)', async (...row) => {
    const [language, width, fontScale, shrunk] = row;
    const window = { width, height: 760, scale: 3, fontScale };
    Dimensions.set({ window, screen: window });
    await renderCard(language);

    expect(
      screen
        .getAllByText(/^(Today|Днес|[MTWFS]|пн|вт|ср|чт|пт|сб|нд)$/)
        .filter((label) => label.props.adjustsFontSizeToFit)
        .map((label) => label.props.children),
    ).toEqual(shrunk);
  });

  it.each<[Language, string, string]>([
    ['en', 'Try again', 'Trying again'],
    ['bg', 'Опитай пак', 'Опитваме пак'],
  ])('names its retry button, also while it retries (%s)', async (language, idle, busy) => {
    const { rerender } = await renderCard(language, { history: undefined, failed: true });
    expect(screen.getByRole('button', { name: idle })).toBeEnabled();

    await rerender(
      <LanguageContext.Provider
        value={{ language, pick: language, phoneLanguage: 'en', setLanguage: jest.fn() }}
      >
        <StreakCard history={undefined} failed retrying onRetry={jest.fn()} />
      </LanguageContext.Provider>,
    );
    expect(screen.getByRole('button', { name: busy })).toBeBusy();
  });
});

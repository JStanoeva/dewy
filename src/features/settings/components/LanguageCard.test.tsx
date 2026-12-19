import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent } from '@testing-library/react-native';

import { LanguageCard } from '@/features/settings/components/LanguageCard';
import { LanguageProvider } from '@/i18n/LanguageProvider';

let mockPhoneLanguages = ['en'];

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-localization', () => ({
  useLocales: () => mockPhoneLanguages.map((languageCode) => ({ languageCode })),
}));
jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning }) };
});

function card() {
  return (
    <LanguageProvider>
      <LanguageCard />
    </LanguageProvider>
  );
}

beforeEach(async () => {
  mockPhoneLanguages = ['en'];
  await AsyncStorage.clear();
});

describe('LanguageCard', () => {
  it('starts on the phone’s language and names the one it gives', async () => {
    mockPhoneLanguages = ['bg', 'en'];
    await render(card());

    expect(
      await screen.findByRole('radio', { name: 'Езикът на телефона, Български' }),
    ).toBeChecked();
    expect(screen.getByRole('radio', { name: 'English' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Български' })).not.toBeChecked();
  });

  it('switches at once, moves the check and keeps the pick for the next start', async () => {
    const user = userEvent.setup();
    const { unmount } = await render(card());

    await user.press(await screen.findByRole('radio', { name: 'Български' }));
    expect(screen.getByRole('radio', { name: 'Български' })).toBeChecked();
    // The phone itself is still in English.
    expect(screen.getByRole('radio', { name: 'Езикът на телефона, English' })).not.toBeChecked();

    await unmount();
    await render(card());
    expect(await screen.findByRole('radio', { name: 'Български' })).toBeChecked();
  });

  it('goes back to following the phone', async () => {
    await AsyncStorage.setItem('dewy.language', 'bg');
    const user = userEvent.setup();
    const { rerender } = await render(card());

    await user.press(await screen.findByRole('radio', { name: 'Езикът на телефона, English' }));
    expect(screen.getByRole('radio', { name: "Phone's language, English" })).toBeChecked();

    mockPhoneLanguages = ['bg'];
    await rerender(card());
    expect(screen.getByRole('radio', { name: 'Езикът на телефона, Български' })).toBeChecked();
  });
});

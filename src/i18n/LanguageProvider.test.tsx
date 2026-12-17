import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';

import type { LanguagePick } from './language';
import { LanguageProvider } from './LanguageProvider';
import { messages } from './messages';
import { useLanguage, useMessages } from './useMessages';

let mockPhoneLanguages = ['en'];

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-localization', () => ({
  useLocales: () => mockPhoneLanguages.map((languageCode) => ({ languageCode })),
}));

let pick: (next: LanguagePick) => void = () => undefined;
let seenInEffects: string[] = [];

// Reads the words both ways: from the hook while drawing, and from messages() in an effect, like the services.
function Probe() {
  const { language, setLanguage } = useLanguage();
  const words = useMessages();
  useEffect(() => {
    pick = setLanguage;
    seenInEffects.push(messages().common.cancel);
  }, [language, setLanguage]);
  return <Text>{words.common.cancel}</Text>;
}

beforeEach(async () => {
  mockPhoneLanguages = ['en'];
  seenInEffects = [];
  await AsyncStorage.clear();
});

async function start() {
  await render(
    <LanguageProvider>
      <Probe />
    </LanguageProvider>,
  );
}

describe('LanguageProvider', () => {
  it('follows the phone until something is picked', async () => {
    mockPhoneLanguages = ['bg', 'en'];
    await start();
    expect(await screen.findByText('Отказ')).toBeOnTheScreen();
    expect(seenInEffects).toEqual(['Отказ']);
  });

  it('starts in the stored pick, whatever the phone speaks', async () => {
    await AsyncStorage.setItem('dewy.language', 'bg');
    await start();
    expect(await screen.findByText('Отказ')).toBeOnTheScreen();
    expect(seenInEffects).toEqual(['Отказ']);
  });

  it('switches at once, outside React too, and keeps the pick', async () => {
    await start();
    expect(await screen.findByText('Cancel')).toBeOnTheScreen();

    await act(async () => pick('bg'));
    expect(screen.getByText('Отказ')).toBeOnTheScreen();
    expect(seenInEffects).toEqual(['Cancel', 'Отказ']);
    expect(await AsyncStorage.getItem('dewy.language')).toBe('bg');
  });
});

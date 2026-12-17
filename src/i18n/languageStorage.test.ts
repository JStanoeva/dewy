import AsyncStorage from '@react-native-async-storage/async-storage';

import { loadLanguagePick, loadStartupLanguagePick, saveLanguagePick } from './languageStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

describe('languageStorage', () => {
  it('stores the pick under one key for the phone', async () => {
    await saveLanguagePick('bg');
    expect(await AsyncStorage.getItem('dewy.language')).toBe('bg');
    expect(await loadLanguagePick()).toBe('bg');
  });

  it('follows the phone when nothing, or an unknown value, is stored', async () => {
    expect(await loadLanguagePick()).toBe('system');
    await AsyncStorage.setItem('dewy.language', 'de');
    expect(await loadLanguagePick()).toBe('system');
  });

  it('follows the phone after a failed read', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('storage unavailable'));
    expect(await loadLanguagePick()).toBe('system');
  });

  it('never throws when a write fails', async () => {
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
    await expect(saveLanguagePick('en')).resolves.toBeUndefined();
  });
});

describe('loadStartupLanguagePick', () => {
  it('answers with the stored pick, or the phone’s language on a first start', async () => {
    expect(await loadStartupLanguagePick()).toBe('system');
    await saveLanguagePick('en');
    expect(await loadStartupLanguagePick()).toBe('en');
  });

  it('falls back to the phone’s language after the cap and ignores a later answer', async () => {
    jest.useFakeTimers();
    let answer: (value: string | null) => void = () => undefined;
    jest
      .spyOn(AsyncStorage, 'getItem')
      .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const settled = jest.fn();
    const loading = loadStartupLanguagePick(1000).then(settled);

    await jest.advanceTimersByTimeAsync(999);
    expect(settled).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    await loading;
    expect(settled).toHaveBeenCalledWith('system');

    answer('bg');
    await jest.advanceTimersByTimeAsync(0);
    expect(settled).toHaveBeenCalledTimes(1);
    expect(settled).toHaveBeenLastCalledWith('system');
  });

  it('answers before the cap when the read is quick', async () => {
    jest.useFakeTimers();
    await AsyncStorage.setItem('dewy.language', 'bg');
    const loading = loadStartupLanguagePick(1000);
    await jest.advanceTimersByTimeAsync(0);
    expect(await loading).toBe('bg');
  });
});

import AsyncStorage from '@react-native-async-storage/async-storage';

import { loadAppearance, loadStartupAppearance, saveAppearance } from './appearanceStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

describe('appearanceStorage', () => {
  it('stores the pick under one key for the phone', async () => {
    expect(await loadAppearance()).toBeNull();
    await saveAppearance('dark');
    expect(await AsyncStorage.getItem('dewy.appearance')).toBe('dark');
    expect(await loadAppearance()).toBe('dark');
  });

  it('reads an unknown stored value as Dewy', async () => {
    await AsyncStorage.setItem('dewy.appearance', 'sepia');
    expect(await loadAppearance()).toBe('auto');
  });

  it('counts a failed read as nothing stored', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('storage unavailable'));
    expect(await loadAppearance()).toBeNull();
  });

  it('never throws when a write fails', async () => {
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk full'));
    await expect(saveAppearance('light')).resolves.toBeUndefined();
  });
});

describe('loadStartupAppearance', () => {
  it('answers with the stored pick, or Dewy on a first start', async () => {
    expect(await loadStartupAppearance()).toBe('auto');
    await saveAppearance('system');
    expect(await loadStartupAppearance()).toBe('system');
  });

  it('falls back to Dewy after the cap and ignores a later answer', async () => {
    jest.useFakeTimers();
    let answer: (value: string | null) => void = () => undefined;
    jest
      .spyOn(AsyncStorage, 'getItem')
      .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const settled = jest.fn();
    const loading = loadStartupAppearance(1000).then(settled);

    await jest.advanceTimersByTimeAsync(999);
    expect(settled).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    await loading;
    expect(settled).toHaveBeenCalledWith('auto');

    answer('dark');
    await jest.advanceTimersByTimeAsync(0);
    expect(settled).toHaveBeenCalledTimes(1);
    expect(settled).toHaveBeenLastCalledWith('auto');
  });

  it('answers before the cap when the read is quick', async () => {
    jest.useFakeTimers();
    await AsyncStorage.setItem('dewy.appearance', 'light');
    const loading = loadStartupAppearance(1000);
    await jest.advanceTimersByTimeAsync(0);
    expect(await loading).toBe('light');
  });
});

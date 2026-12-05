import AsyncStorage from '@react-native-async-storage/async-storage';
import * as aesjs from 'aes-js';

import { secureSessionStorage } from '@/lib/secureSessionStorage';

const mockSecureStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockSecureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    if (value.length > 2048) {
      throw new Error('SecureStore values are capped at 2048 bytes');
    }
    mockSecureStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    mockSecureStore.delete(key);
  },
}));

jest.mock('expo-crypto', () => {
  const { webcrypto } = jest.requireActual<{ webcrypto: Crypto }>('node:crypto');
  return { getRandomValues: (array: Uint8Array<ArrayBuffer>) => webcrypto.getRandomValues(array) };
});

const storageKey = 'sb-test-auth-token';

function sessionFor(displayName: string, padding = 300) {
  return JSON.stringify({
    access_token: `test-access-${'x'.repeat(padding)}`,
    refresh_token: 'test-refresh',
    user: { email: 'tester@example.test', user_metadata: { display_name: displayName } },
  });
}

async function storedParts() {
  const stored = await AsyncStorage.getItem(storageKey);
  if (!stored) {
    throw new Error('nothing stored');
  }
  const [ivHex, cipherHex] = stored.split(':');
  return { ivHex, cipherHex };
}

beforeEach(async () => {
  mockSecureStore.clear();
  await AsyncStorage.clear();
});

describe('secureSessionStorage', () => {
  it.each(['Мария Иванова', '山田花子', 'مريم', 'Zoë 💧🇧🇬', '👩🏽‍🔬 Dr. Ana'])(
    'round-trips a session for %s',
    async (displayName) => {
      const session = sessionFor(displayName);
      await secureSessionStorage.setItem(storageKey, session);
      expect(await secureSessionStorage.getItem(storageKey)).toBe(session);
    },
  );

  it('keeps only the key in SecureStore and the encrypted session in AsyncStorage', async () => {
    await secureSessionStorage.setItem(storageKey, sessionFor('Zoë 💧'));

    expect(mockSecureStore.get(storageKey)).toMatch(/^[0-9a-f]{64}$/);
    const stored = await AsyncStorage.getItem(storageKey);
    expect(stored).toMatch(/^[0-9a-f]{32}:[0-9a-f]+$/);
    expect(stored).not.toContain('test-refresh');
    expect(stored).not.toContain('tester@example.test');
  });

  it('stores a session over 2 KB without putting it in SecureStore', async () => {
    const session = sessionFor('Мария Иванова 💧', 3000);
    expect(session.length).toBeGreaterThan(2048);

    await secureSessionStorage.setItem(storageKey, session);

    expect(await secureSessionStorage.getItem(storageKey)).toBe(session);
    expect(mockSecureStore.get(storageKey)).toHaveLength(64);
  });

  it('reuses the key but draws a new IV for every write', async () => {
    const session = sessionFor('Zoë');
    await secureSessionStorage.setItem(storageKey, session);
    const firstKey = mockSecureStore.get(storageKey);
    const first = await storedParts();

    await secureSessionStorage.setItem(storageKey, session);
    const second = await storedParts();

    expect(mockSecureStore.get(storageKey)).toBe(firstKey);
    expect(second.ivHex).not.toBe(first.ivHex);
    expect(second.cipherHex).not.toBe(first.cipherHex);
    expect(await secureSessionStorage.getItem(storageKey)).toBe(session);
  });

  it('gives each storage key its own encryption key', async () => {
    const verifierKey = `${storageKey}-code-verifier`;
    const session = sessionFor('Zoë');
    await secureSessionStorage.setItem(storageKey, session);
    await secureSessionStorage.setItem(verifierKey, 'test-verifier');

    expect(mockSecureStore.get(verifierKey)).not.toBe(mockSecureStore.get(storageKey));
    await secureSessionStorage.removeItem(verifierKey);
    expect(await secureSessionStorage.getItem(storageKey)).toBe(session);
  });

  it('reads a session saved by an earlier build as hex IV and AES-256-CTR ciphertext', async () => {
    const keyHex = 'ab'.repeat(32);
    const iv = new Uint8Array(16).fill(7);
    const session = sessionFor('山田花子 💧');
    const cipher = new aesjs.ModeOfOperation.ctr(
      aesjs.utils.hex.toBytes(keyHex),
      new aesjs.Counter(iv),
    );
    const cipherHex = aesjs.utils.hex.fromBytes(cipher.encrypt(aesjs.utils.utf8.toBytes(session)));
    mockSecureStore.set(storageKey, keyHex);
    await AsyncStorage.setItem(storageKey, `${aesjs.utils.hex.fromBytes(iv)}:${cipherHex}`);

    expect(await secureSessionStorage.getItem(storageKey)).toBe(session);
  });

  it.each([
    ['another valid key', 'cd'.repeat(32)],
    ['a key of the wrong length', 'abcd'],
    ['a damaged key', 'not-a-hex-key'],
  ])('reads the session as signed out under %s', async (_label, wrongKey) => {
    await secureSessionStorage.setItem(storageKey, sessionFor('Zoë', 3000));
    mockSecureStore.set(storageKey, wrongKey);

    expect(await secureSessionStorage.getItem(storageKey)).toBeNull();
  });

  it('reads a session whose key is gone as signed out, then starts over with a new key', async () => {
    await secureSessionStorage.setItem(storageKey, sessionFor('Zoë'));
    const lostKey = mockSecureStore.get(storageKey);
    mockSecureStore.delete(storageKey);

    expect(await secureSessionStorage.getItem(storageKey)).toBeNull();

    const nextSession = sessionFor('Мария Иванова');
    await secureSessionStorage.setItem(storageKey, nextSession);
    expect(mockSecureStore.get(storageKey)).not.toBe(lostKey);
    expect(await secureSessionStorage.getItem(storageKey)).toBe(nextSession);
  });

  it('reads nothing stored as signed out', async () => {
    expect(await secureSessionStorage.getItem(storageKey)).toBeNull();
  });

  it.each([
    ['an empty value', ''],
    ['text without a separator', 'plain-text'],
    ['a session saved without encryption', sessionFor('Zoë')],
    ['a missing IV', `:${'ab'.repeat(8)}`],
    ['a missing ciphertext', `${'ab'.repeat(16)}:`],
    ['a short IV', `${'ab'.repeat(8)}:${'ab'.repeat(8)}`],
    ['a non-hex IV', `${'zz'.repeat(16)}:${'ab'.repeat(8)}`],
    ['a non-hex ciphertext', `${'ab'.repeat(16)}:zzzz`],
  ])('reads %s as signed out', async (_label, malformed) => {
    await secureSessionStorage.setItem(storageKey, sessionFor('Zoë'));
    await AsyncStorage.setItem(storageKey, malformed);

    expect(await secureSessionStorage.getItem(storageKey)).toBeNull();
  });

  it('reads ciphertext that no longer decodes as UTF-8 as signed out', async () => {
    await secureSessionStorage.setItem(storageKey, sessionFor('Zoe'));
    const { ivHex, cipherHex } = await storedParts();
    // Flipping the top bit of an ASCII byte always leaves invalid UTF-8 behind.
    const flipped = (parseInt(cipherHex.slice(0, 2), 16) ^ 0x80).toString(16).padStart(2, '0');
    await AsyncStorage.setItem(storageKey, `${ivHex}:${flipped}${cipherHex.slice(2)}`);

    expect(await secureSessionStorage.getItem(storageKey)).toBeNull();
  });

  it('clears both stores on removeItem and mints a new key for the next session', async () => {
    const session = sessionFor('Zoë');
    await secureSessionStorage.setItem(storageKey, session);
    const oldKey = mockSecureStore.get(storageKey);

    await secureSessionStorage.removeItem(storageKey);

    expect(await AsyncStorage.getItem(storageKey)).toBeNull();
    expect(mockSecureStore.has(storageKey)).toBe(false);
    expect(await secureSessionStorage.getItem(storageKey)).toBeNull();

    await secureSessionStorage.setItem(storageKey, session);
    expect(mockSecureStore.get(storageKey)).not.toBe(oldKey);
  });
});

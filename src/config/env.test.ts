import type * as envModule from '@/config/env';

type Vars = { url?: string; key?: string };

const urlName = 'EXPO_PUBLIC_SUPABASE_URL';
const keyName = 'EXPO_PUBLIC_SUPABASE_KEY';
const shellVars: Vars = { url: process.env[urlName], key: process.env[keyName] };

const projectUrl = 'https://abcd1234.supabase.co';
const publishableKey = 'sb_publishable_test-key';

function setVar(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

// env.ts validates on import, so each case sets both variables and loads a fresh copy.
function loadEnv({ url, key }: Vars): typeof envModule {
  setVar(urlName, url);
  setVar(keyName, key);
  let loaded: typeof envModule | undefined;
  jest.isolateModules(() => {
    loaded = jest.requireActual<typeof envModule>('@/config/env');
  });
  if (!loaded) {
    throw new Error('env.ts did not load');
  }
  return loaded;
}

afterEach(() => {
  setVar(urlName, shellVars.url);
  setVar(keyName, shellVars.key);
});

describe('env', () => {
  it('accepts a project URL with a publishable key', () => {
    const { env, envProblems } = loadEnv({ url: projectUrl, key: publishableKey });

    expect(env).toEqual({ supabaseUrl: projectUrl, supabaseKey: publishableKey });
    expect(envProblems).toEqual([]);
  });

  it('accepts an http URL, as a local Supabase uses', () => {
    const { env } = loadEnv({ url: 'http://127.0.0.1:54321', key: publishableKey });

    expect(env?.supabaseUrl).toBe('http://127.0.0.1:54321');
  });

  it('trims a padded key', () => {
    const { env, envProblems } = loadEnv({ url: projectUrl, key: `  ${publishableKey} \n` });

    expect(env?.supabaseKey).toBe(publishableKey);
    expect(envProblems).toEqual([]);
  });

  it.each([
    ['a legacy JWT anon key', 'eyJfake.legacy-jwt.key'],
    ['a secret key', 'sb_secret_not-a-real-key'],
    ['the .env.example placeholder', 'your-publishable-key'],
    ['an empty key', ''],
  ])('rejects %s', (_label, key) => {
    const { env, envProblems } = loadEnv({ url: projectUrl, key });

    expect(env).toBeNull();
    expect(envProblems).toEqual([expect.stringMatching(/^EXPO_PUBLIC_SUPABASE_KEY /)]);
  });

  it.each([
    ['the .env.example placeholder', 'https://your-project-ref.supabase.co'],
    ['a URL without a scheme', 'abcd1234.supabase.co'],
    ['a scheme other than http or https', 'ftp://abcd1234.supabase.co'],
    ['an empty URL', ''],
  ])('rejects %s as the URL', (_label, url) => {
    const { env, envProblems } = loadEnv({ url, key: publishableKey });

    expect(env).toBeNull();
    expect(envProblems).toEqual([expect.stringMatching(/^EXPO_PUBLIC_SUPABASE_URL /)]);
  });

  it('names both variables when they are missing', () => {
    const { env, envProblems } = loadEnv({});

    expect(env).toBeNull();
    expect(envProblems).toEqual([
      expect.stringMatching(/^EXPO_PUBLIC_SUPABASE_URL /),
      expect.stringMatching(/^EXPO_PUBLIC_SUPABASE_KEY /),
    ]);
  });
});

import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { env } from '@/config/env';
import type { Database } from '@/types/database.types';

import { fetchWithTimeout } from './fetchWithTimeout';
import { secureSessionStorage } from './secureSessionStorage';

// The fallbacks only keep this import from throwing when env is invalid; App then shows ConfigErrorScreen.
const supabaseUrl = env?.supabaseUrl ?? 'https://invalid.localhost';

// supabase-js's own default, so the login already stored on a phone is still found under it.
export const authStorageKey = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;

export const supabase = createClient<Database>(supabaseUrl, env?.supabaseKey ?? 'invalid', {
  auth: {
    storage: secureSessionStorage,
    storageKey: authStorageKey,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: { fetch: fetchWithTimeout },
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});

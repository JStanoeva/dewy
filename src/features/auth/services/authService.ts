import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js';

import { messages } from '@/i18n/messages';
import { secureSessionStorage } from '@/lib/secureSessionStorage';
import { authStorageKey, supabase } from '@/lib/supabase';

type Credentials = {
  email: string;
  password: string;
};

export async function signUp({ name, email, password }: Credentials & { name: string }) {
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: name } },
  });
  if (error) {
    throw error;
  }
}

export async function signIn({ email, password }: Credentials) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    throw error;
  }
}

// With 'local' the session leaves this device even when the server can't be reached, so an error with the session gone only means a server call failed.
export async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error && (await secureSessionStorage.getItem(authStorageKey)) !== null) {
    throw error;
  }
}

// Thrown when the change itself fails, because its answer can be lost after the server saved the new password.
export class PasswordUpdateError extends Error {
  readonly reason: unknown;

  constructor(reason: unknown) {
    super('The password update failed');
    this.reason = reason;
  }
}

type PasswordChange = {
  email: string;
  current: string;
  next: string;
};

// A wrong current password fails the sign-in and leaves this phone's session as it was.
export async function changePassword({ email, current, next }: PasswordChange) {
  const { error: checkError } = await supabase.auth.signInWithPassword({
    email,
    password: current,
  });
  if (checkError) {
    throw checkError;
  }
  // Needed when the project's "Require current password" is on; the server ignores it while that is off.
  const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
  if (error) {
    throw new PasswordUpdateError(error);
  }
}

type AuthErrorFeedback = {
  field: 'email' | 'password' | 'root';
  message: string;
};

export function getAuthErrorFeedback(error: unknown): AuthErrorFeedback {
  const { auth, common } = messages();
  if (isAuthRetryableFetchError(error)) {
    return {
      field: 'root',
      message: auth.errors.unreachable,
    };
  }
  if (isAuthError(error)) {
    switch (error.code) {
      case 'invalid_credentials':
        return { field: 'root', message: auth.errors.logInWrong };
      case 'user_already_exists':
      case 'email_exists':
        return { field: 'email', message: auth.errors.emailTaken };
      case 'email_address_invalid':
        return { field: 'email', message: auth.errors.emailInvalid };
      case 'weak_password':
        return { field: 'password', message: auth.errors.passwordWeak };
      case 'over_request_rate_limit':
        return { field: 'root', message: auth.errors.tooManyTries };
    }
  }
  return { field: 'root', message: common.unknownError };
}

type ChangePasswordFeedback = {
  field: 'current' | 'next' | 'root';
  message: string;
};

export function getChangePasswordFeedback(error: unknown): ChangePasswordFeedback {
  const { auth, common } = messages();
  const duringUpdate = error instanceof PasswordUpdateError;
  const cause = duringUpdate ? error.reason : error;
  if (isAuthRetryableFetchError(cause)) {
    return {
      field: 'root',
      message: duringUpdate ? auth.errors.passwordMaybeChanged : auth.errors.unreachable,
    };
  }
  if (isAuthError(cause)) {
    switch (cause.code) {
      case 'invalid_credentials':
        return { field: 'current', message: auth.errors.currentPasswordWrong };
      case 'same_password':
        return { field: 'next', message: auth.errors.passwordUnchanged };
      case 'weak_password':
        return { field: 'next', message: auth.errors.passwordWeak };
      case 'over_request_rate_limit':
        return { field: 'root', message: auth.errors.tooManyTries };
    }
  }
  return { field: 'root', message: common.unknownError };
}

import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js';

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
  if (isAuthRetryableFetchError(error)) {
    return {
      field: 'root',
      message: "We couldn't reach Dewy. Check your connection and try again.",
    };
  }
  if (isAuthError(error)) {
    switch (error.code) {
      case 'invalid_credentials':
        return { field: 'root', message: "That email and password don't match. Try again." };
      case 'user_already_exists':
      case 'email_exists':
        return { field: 'email', message: 'This email already has an account. Log in instead.' };
      case 'email_address_invalid':
        return { field: 'email', message: 'Enter a valid email address' };
      case 'weak_password':
        return { field: 'password', message: 'That password is too easy to guess. Try another.' };
      case 'over_request_rate_limit':
        return { field: 'root', message: 'Too many tries. Wait a minute, then try again.' };
    }
  }
  return { field: 'root', message: 'Something went wrong. Please try again.' };
}

type ChangePasswordFeedback = {
  field: 'current' | 'next' | 'root';
  message: string;
};

export function getChangePasswordFeedback(error: unknown): ChangePasswordFeedback {
  const duringUpdate = error instanceof PasswordUpdateError;
  const cause = duringUpdate ? error.reason : error;
  if (isAuthRetryableFetchError(cause)) {
    return {
      field: 'root',
      message: duringUpdate
        ? "We couldn't reach Dewy, so your password may already be changed. If your current one stops working, log in with the new one."
        : "We couldn't reach Dewy. Check your connection and try again.",
    };
  }
  if (isAuthError(cause)) {
    switch (cause.code) {
      case 'invalid_credentials':
        return { field: 'current', message: "That's not your current password" };
      case 'same_password':
        return { field: 'next', message: "That's already your password. Pick a new one." };
      case 'weak_password':
        return { field: 'next', message: 'That password is too easy to guess. Try another.' };
      case 'over_request_rate_limit':
        return { field: 'root', message: 'Too many tries. Wait a minute, then try again.' };
    }
  }
  return { field: 'root', message: 'Something went wrong. Please try again.' };
}

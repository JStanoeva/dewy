import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthWeakPasswordError,
} from '@supabase/supabase-js';

import {
  changePassword,
  getAuthErrorFeedback,
  getChangePasswordFeedback,
  PasswordUpdateError,
  signOut,
} from '@/features/auth/services/authService';

const mockSignInWithPassword = jest.fn();
const mockSignOut = jest.fn();
const mockUpdateUser = jest.fn();
const mockStoredSession = jest.fn();

jest.mock('@/lib/supabase', () => ({
  authStorageKey: 'sb-test-auth-token',
  supabase: {
    auth: {
      signInWithPassword: (credentials: unknown) => mockSignInWithPassword(credentials),
      signOut: (options: unknown) => mockSignOut(options),
      updateUser: (attributes: unknown) => mockUpdateUser(attributes),
    },
  },
}));
jest.mock('@/lib/secureSessionStorage', () => ({
  secureSessionStorage: { getItem: (key: string) => mockStoredSession(key) },
}));

const change = { email: 'ana@example.com', current: 'old-pass', next: 'fresh-pass' };
const offline = () => new AuthRetryableFetchError('Failed to fetch', 0);

beforeEach(() => {
  mockSignInWithPassword.mockReset();
  mockSignOut.mockReset();
  mockUpdateUser.mockReset();
  mockStoredSession.mockReset();
});

describe('signOut', () => {
  it('signs only this phone out', async () => {
    mockSignOut.mockResolvedValue({ error: null });
    await expect(signOut()).resolves.toBeUndefined();
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('counts a failed server revoke as logged out once the session has left the phone', async () => {
    const revokeFailed = new AuthApiError('Internal server error', 500, 'unexpected_failure');
    mockSignOut.mockResolvedValue({ error: revokeFailed });
    mockStoredSession.mockResolvedValue(null);
    await expect(signOut()).resolves.toBeUndefined();
    expect(mockStoredSession).toHaveBeenCalledWith('sb-test-auth-token');
  });

  it('counts an offline logout as logged out once the session has left the phone', async () => {
    mockSignOut.mockResolvedValue({ error: offline() });
    mockStoredSession.mockResolvedValue(null);
    await expect(signOut()).resolves.toBeUndefined();
  });

  it('fails with the returned error while the session is still on the phone', async () => {
    const stillSignedIn = offline();
    mockSignOut.mockResolvedValue({ error: stillSignedIn });
    mockStoredSession.mockResolvedValue('{"access_token":"stored"}');
    await expect(signOut()).rejects.toBe(stillSignedIn);
  });

  it('passes on an error the sign-out throws', async () => {
    const thrown = new Error('The keystore is unavailable');
    mockSignOut.mockRejectedValue(thrown);
    await expect(signOut()).rejects.toBe(thrown);
    expect(mockStoredSession).not.toHaveBeenCalled();
  });
});

describe('changePassword', () => {
  it('checks the current password first, then sends the new one with it', async () => {
    const calls: string[] = [];
    mockSignInWithPassword.mockImplementation(async () => {
      calls.push('check');
      return { data: {}, error: null };
    });
    mockUpdateUser.mockImplementation(async () => {
      calls.push('update');
      return { data: {}, error: null };
    });
    await changePassword(change);
    expect(calls).toEqual(['check', 'update']);
    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: 'ana@example.com',
      password: 'old-pass',
    });
    expect(mockUpdateUser).toHaveBeenCalledWith({
      password: 'fresh-pass',
      current_password: 'old-pass',
    });
  });

  it('stops at a wrong current password and passes its error on untagged', async () => {
    const wrong = new AuthApiError('Invalid login credentials', 400, 'invalid_credentials');
    mockSignInWithPassword.mockResolvedValue({ data: {}, error: wrong });
    const failure = changePassword(change);
    await expect(failure).rejects.toBe(wrong);
    expect(mockUpdateUser).not.toHaveBeenCalled();
  });

  it('tags an error from the change itself', async () => {
    const same = new AuthApiError('New password should be different', 422, 'same_password');
    mockSignInWithPassword.mockResolvedValue({ data: {}, error: null });
    mockUpdateUser.mockResolvedValue({ data: {}, error: same });
    const failure = changePassword(change);
    await expect(failure).rejects.toBeInstanceOf(PasswordUpdateError);
    await expect(failure).rejects.toHaveProperty('reason', same);
  });
});

describe('getAuthErrorFeedback', () => {
  const generic = { field: 'root', message: 'Something went wrong. Please try again.' };

  it('asks for a retry when Dewy could not be reached', () => {
    expect(getAuthErrorFeedback(offline())).toEqual({
      field: 'root',
      message: "We couldn't reach Dewy. Check your connection and try again.",
    });
  });

  it('shows wrong credentials above the form, without saying which field is wrong', () => {
    const wrong = new AuthApiError('Invalid login credentials', 400, 'invalid_credentials');
    expect(getAuthErrorFeedback(wrong)).toEqual({
      field: 'root',
      message: "That email and password don't match. Try again.",
    });
  });

  it.each(['user_already_exists', 'email_exists'])(
    'sends a taken email (%s) to log in instead',
    (code) => {
      const taken = new AuthApiError('User already registered', 422, code);
      expect(getAuthErrorFeedback(taken)).toEqual({
        field: 'email',
        message: 'This email already has an account. Log in instead.',
      });
    },
  );

  it('puts an address the server refuses on the Email field', () => {
    const invalid = new AuthApiError('Email address is invalid', 400, 'email_address_invalid');
    expect(getAuthErrorFeedback(invalid)).toEqual({
      field: 'email',
      message: 'Enter a valid email address',
    });
  });

  it('puts a weak password on the Password field', () => {
    const weak = new AuthWeakPasswordError('Password is known to be weak', 422, ['pwned']);
    expect(getAuthErrorFeedback(weak)).toEqual({
      field: 'password',
      message: 'That password is too easy to guess. Try another.',
    });
  });

  it('asks for a pause after too many tries', () => {
    const limited = new AuthApiError('Request rate limit reached', 429, 'over_request_rate_limit');
    expect(getAuthErrorFeedback(limited)).toEqual({
      field: 'root',
      message: 'Too many tries. Wait a minute, then try again.',
    });
  });

  it('falls back to a general message for an auth error it does not know', () => {
    const disabled = new AuthApiError('Signups not allowed', 422, 'signup_disabled');
    const noCode = new AuthApiError('Unexpected failure', 500, undefined);
    expect(getAuthErrorFeedback(disabled)).toEqual(generic);
    expect(getAuthErrorFeedback(noCode)).toEqual(generic);
  });

  it('falls back to a general message for anything that is not an auth error', () => {
    for (const error of [new Error('boom'), 'boom', null, undefined]) {
      expect(getAuthErrorFeedback(error)).toEqual(generic);
    }
  });

  it('ignores a plain object that only looks like an auth error', () => {
    expect(getAuthErrorFeedback({ code: 'invalid_credentials', status: 400 })).toEqual(generic);
  });
});

describe('getChangePasswordFeedback', () => {
  it('puts a wrong current password on the Current field', () => {
    const wrong = new AuthApiError('Invalid login credentials', 400, 'invalid_credentials');
    expect(getChangePasswordFeedback(wrong)).toEqual({
      field: 'current',
      message: "That's not your current password",
    });
  });

  it('asks for a retry when the check could not reach Dewy', () => {
    expect(getChangePasswordFeedback(offline())).toEqual({
      field: 'root',
      message: "We couldn't reach Dewy. Check your connection and try again.",
    });
  });

  it('warns that the password may have changed when the change itself could not reach Dewy', () => {
    expect(getChangePasswordFeedback(new PasswordUpdateError(offline()))).toEqual({
      field: 'root',
      message:
        "We couldn't reach Dewy, so your password may already be changed. If your current one stops working, log in with the new one.",
    });
  });

  it('tells the two network cases apart through the whole change', async () => {
    mockSignInWithPassword.mockResolvedValue({ data: {}, error: offline() });
    const checkFailure = await changePassword(change).catch((error: unknown) => error);
    expect(getChangePasswordFeedback(checkFailure).message).toBe(
      "We couldn't reach Dewy. Check your connection and try again.",
    );

    mockSignInWithPassword.mockResolvedValue({ data: {}, error: null });
    mockUpdateUser.mockResolvedValue({ data: {}, error: offline() });
    const updateFailure = await changePassword(change).catch((error: unknown) => error);
    expect(getChangePasswordFeedback(updateFailure).message).toMatch(/may already be changed/);
  });

  it('puts a password that is already in use or too weak on the New field', () => {
    const same = new AuthApiError('New password should be different', 422, 'same_password');
    const weak = new AuthWeakPasswordError('Password is known to be weak', 422, ['pwned']);
    expect(getChangePasswordFeedback(new PasswordUpdateError(same))).toEqual({
      field: 'next',
      message: "That's already your password. Pick a new one.",
    });
    expect(getChangePasswordFeedback(new PasswordUpdateError(weak))).toEqual({
      field: 'next',
      message: 'That password is too easy to guess. Try another.',
    });
  });

  it('asks for a pause after too many tries', () => {
    const limited = new AuthApiError('Request rate limit reached', 429, 'over_request_rate_limit');
    expect(getChangePasswordFeedback(limited)).toEqual({
      field: 'root',
      message: 'Too many tries. Wait a minute, then try again.',
    });
  });

  it('never turns validation_failed into password copy', () => {
    const invalid = new AuthApiError('Password cannot be longer', 400, 'validation_failed');
    expect(getChangePasswordFeedback(new PasswordUpdateError(invalid))).toEqual({
      field: 'root',
      message: 'Something went wrong. Please try again.',
    });
    expect(getChangePasswordFeedback(new Error('boom')).field).toBe('root');
  });
});

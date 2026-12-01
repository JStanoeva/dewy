import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthWeakPasswordError,
} from '@supabase/supabase-js';

import {
  changePassword,
  getChangePasswordFeedback,
  PasswordUpdateError,
} from '@/features/auth/services/authService';

const mockSignInWithPassword = jest.fn();
const mockUpdateUser = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: (credentials: unknown) => mockSignInWithPassword(credentials),
      updateUser: (attributes: unknown) => mockUpdateUser(attributes),
    },
  },
}));

const change = { email: 'ana@example.com', current: 'old-pass', next: 'fresh-pass' };
const offline = () => new AuthRetryableFetchError('Failed to fetch', 0);

beforeEach(() => {
  mockSignInWithPassword.mockReset();
  mockUpdateUser.mockReset();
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

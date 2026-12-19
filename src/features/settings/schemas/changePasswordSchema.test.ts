import { changePasswordSchema } from '@/features/settings/schemas/changePasswordSchema';
import { bg } from '@/i18n/bg';
import { setCurrentMessages } from '@/i18n/messages';

// The form shows the first message on each field, as the resolver does.
function firstErrors(values: { current: string; next: string; confirm: string }) {
  const result = changePasswordSchema.safeParse(values);
  const errors: Record<string, string> = {};
  for (const issue of result.error?.issues ?? []) {
    const field = issue.path.join('.');
    errors[field] ??= issue.message;
  }
  return errors;
}

afterEach(() => setCurrentMessages('en'));

describe('changePasswordSchema', () => {
  it('accepts a new password that differs from the current one and is typed twice', () => {
    const values = { current: 'old-pass', next: 'fresh-pass-1', confirm: 'fresh-pass-1' };
    expect(changePasswordSchema.safeParse(values)).toEqual({ success: true, data: values });
  });

  it('asks for every field on an empty form, not for a match or a difference', () => {
    expect(firstErrors({ current: '', next: '', confirm: '' })).toEqual({
      current: 'Enter your current password',
      next: 'Choose a password',
      confirm: 'Type your new password again',
    });
  });

  it('takes a current password of any length, since older accounts may have short ones', () => {
    expect(firstErrors({ current: 'abc123', next: 'fresh-pass', confirm: 'fresh-pass' })).toEqual(
      {},
    );
  });

  it('needs at least 8 characters in the new password', () => {
    expect(firstErrors({ current: 'old-pass', next: 'seven77', confirm: 'seven77' })).toEqual({
      next: 'Use at least 8 characters',
    });
  });

  it('allows 72 bytes and refuses 73, counting an accented letter as two', () => {
    const atCap = 'é'.repeat(36);
    const overCap = `${atCap}a`;
    expect(firstErrors({ current: 'old-pass', next: atCap, confirm: atCap })).toEqual({});
    expect(firstErrors({ current: 'old-pass', next: overCap, confirm: overCap })).toEqual({
      next: 'Use 72 characters or fewer (accents, emoji and non-Latin letters count extra)',
    });
  });

  it('refuses a new password equal to the current one', () => {
    expect(firstErrors({ current: 'same-pass', next: 'same-pass', confirm: 'same-pass' })).toEqual({
      next: "That's your current password. Pick a new one.",
    });
  });

  it('refuses a confirmation that differs from the new password', () => {
    expect(firstErrors({ current: 'old-pass', next: 'fresh-pass', confirm: 'fresh-pasS' })).toEqual(
      { confirm: "These passwords don't match" },
    );
  });

  it('answers in the language that is on when the form is checked', () => {
    setCurrentMessages('bg');
    const { errors } = bg.changePassword;
    expect(firstErrors({ current: '', next: '', confirm: '' })).toEqual({
      current: errors.currentMissing,
      next: bg.auth.errors.newPasswordMissing,
      confirm: errors.confirmMissing,
    });
    expect(firstErrors({ current: 'same-pass', next: 'same-pass', confirm: 'other' })).toEqual({
      next: errors.unchanged,
      confirm: errors.mismatch,
    });
  });

  it('shows a short new password and a mismatch together', () => {
    expect(firstErrors({ current: 'old-pass', next: 'seven77', confirm: 'seven78' })).toEqual({
      next: 'Use at least 8 characters',
      confirm: "These passwords don't match",
    });
  });
});

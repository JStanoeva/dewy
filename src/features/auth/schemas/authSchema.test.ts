import { logInSchema, signUpSchema, type AuthFormValues } from '@/features/auth/schemas/authSchema';
import { bg } from '@/i18n/bg';
import { setCurrentMessages } from '@/i18n/messages';

const valid: AuthFormValues = { name: 'Ana', email: 'ana@example.com', password: 'fresh-pass' };
const capMessage = 'Use 72 characters or fewer (accents, emoji and non-Latin letters count extra)';

// The form shows the first message on each field, as the resolver does.
function firstErrors(schema: typeof signUpSchema | typeof logInSchema, values: AuthFormValues) {
  const result = schema.safeParse(values);
  const errors: Record<string, string> = {};
  for (const issue of result.error?.issues ?? []) {
    errors[issue.path.join('.')] ??= issue.message;
  }
  return errors;
}

const signUpErrors = (values: Partial<AuthFormValues>) =>
  firstErrors(signUpSchema, { ...valid, ...values });
const logInErrors = (values: Partial<AuthFormValues>) =>
  firstErrors(logInSchema, { ...valid, ...values });

describe('signUpSchema', () => {
  it('trims the name and email but keeps the password exactly as typed', () => {
    expect(
      signUpSchema.parse({
        name: '  Ana Maria ',
        email: ' ana@example.com  ',
        password: ' pass word ',
      }),
    ).toEqual({ name: 'Ana Maria', email: 'ana@example.com', password: ' pass word ' });
  });

  it('asks for every field on an empty form', () => {
    expect(signUpErrors({ name: '', email: '', password: '' })).toEqual({
      name: 'Tell us what to call you',
      email: 'Enter your email',
      password: 'Choose a password',
    });
  });

  describe('password', () => {
    it('refuses 7 characters and accepts 8', () => {
      expect(signUpErrors({ password: 'seven77' })).toEqual({
        password: 'Use at least 8 characters',
      });
      expect(signUpErrors({ password: 'eight888' })).toEqual({});
    });

    it('allows 72 plain characters and refuses 73', () => {
      expect(signUpErrors({ password: 'a'.repeat(72) })).toEqual({});
      expect(signUpErrors({ password: 'a'.repeat(73) })).toEqual({ password: capMessage });
    });

    it('counts bytes, so 19 emoji are over the cap while 18 fit', () => {
      expect(signUpErrors({ password: '🌙'.repeat(18) })).toEqual({});
      expect(signUpErrors({ password: '🌙'.repeat(19) })).toEqual({ password: capMessage });
    });

    it('refuses a short accented or non-Latin password once it passes 72 bytes', () => {
      expect(signUpErrors({ password: 'é'.repeat(37) })).toEqual({ password: capMessage });
      expect(signUpErrors({ password: 'пароль'.repeat(7) })).toEqual({ password: capMessage });
    });
  });

  describe('name', () => {
    it('allows 40 characters once the spaces around them are trimmed', () => {
      expect(signUpSchema.parse({ ...valid, name: `  ${'a'.repeat(40)}  ` }).name).toBe(
        'a'.repeat(40),
      );
    });

    it('refuses 41 characters even with spaces around them', () => {
      expect(signUpErrors({ name: ` ${'a'.repeat(41)} ` })).toEqual({
        name: 'Keep your name to 40 characters or fewer',
      });
    });

    it('asks for a name made only of spaces', () => {
      expect(signUpErrors({ name: '   ' })).toEqual({ name: 'Tell us what to call you' });
    });
  });

  describe('email', () => {
    it('asks for an email made only of spaces', () => {
      expect(signUpErrors({ email: '   ' })).toEqual({ email: 'Enter your email' });
    });

    it('refuses an address that is not an email', () => {
      for (const email of ['ana', 'ana@', '@example.com', 'ana example.com']) {
        expect(signUpErrors({ email })).toEqual({ email: 'Enter a valid email address' });
      }
    });
  });
});

describe('logInSchema', () => {
  it('ignores the name, so an empty one passes', () => {
    expect(logInErrors({ name: '' })).toEqual({});
  });

  it('accepts any password that is not empty, since older accounts may have short ones', () => {
    expect(logInErrors({ password: 'abc' })).toEqual({});
    expect(logInErrors({ password: '' })).toEqual({ password: 'Enter your password' });
  });

  it('leaves the byte cap to sign-up, so a long password can still log in', () => {
    expect(logInErrors({ password: '🌙'.repeat(19) })).toEqual({});
  });

  it('checks the email the same way as sign-up', () => {
    expect(logInErrors({ email: '' })).toEqual({ email: 'Enter your email' });
    expect(logInErrors({ email: 'ana@' })).toEqual({ email: 'Enter a valid email address' });
    expect(logInSchema.parse({ ...valid, email: ' ana@example.com ' }).email).toBe(
      'ana@example.com',
    );
  });
});

describe('after a switch to Bulgarian', () => {
  beforeEach(() => setCurrentMessages('bg'));
  afterEach(() => setCurrentMessages('en'));

  it('gives every error in Bulgarian, though the schemas were built in English', () => {
    const { errors } = bg.auth;
    expect(signUpErrors({ name: '', email: '', password: '' })).toEqual({
      name: errors.nameMissing,
      email: errors.emailMissing,
      password: errors.newPasswordMissing,
    });
    expect(signUpErrors({ name: 'a'.repeat(41), email: 'ana@', password: 'seven77' })).toEqual({
      name: errors.nameTooLong,
      email: errors.emailInvalid,
      password: errors.passwordTooShort,
    });
    expect(signUpErrors({ password: 'a'.repeat(73) })).toEqual({
      password: errors.passwordTooLong,
    });
    expect(logInErrors({ password: '' })).toEqual({ password: errors.passwordMissing });
  });
});

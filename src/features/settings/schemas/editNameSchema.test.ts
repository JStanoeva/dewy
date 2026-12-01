import { editNameSchema } from '@/features/settings/schemas/editNameSchema';

describe('editNameSchema', () => {
  it('trims the name', () => {
    expect(editNameSchema.parse({ name: '  Tora  ' })).toEqual({ name: 'Tora' });
  });

  it('asks for a name when it is empty or only spaces', () => {
    for (const name of ['', '   ']) {
      const result = editNameSchema.safeParse({ name });
      expect(result.error?.issues[0]?.message).toBe('Tell us what to call you');
    }
  });

  it('allows 40 characters and refuses 41', () => {
    expect(editNameSchema.safeParse({ name: 'a'.repeat(40) }).success).toBe(true);
    const result = editNameSchema.safeParse({ name: 'a'.repeat(41) });
    expect(result.error?.issues[0]?.message).toBe('Keep your name to 40 characters or fewer');
  });

  it('counts an emoji as one character, as the database does', () => {
    expect(editNameSchema.safeParse({ name: '🌙'.repeat(40) }).success).toBe(true);
    expect(editNameSchema.safeParse({ name: '🌙'.repeat(41) }).success).toBe(false);
  });

  it('counts the 40 after trimming', () => {
    expect(editNameSchema.parse({ name: ` ${'a'.repeat(40)} ` })).toEqual({ name: 'a'.repeat(40) });
  });
});

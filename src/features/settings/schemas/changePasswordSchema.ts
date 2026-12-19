import { z } from 'zod';

import { password } from '@/features/auth/schemas/authSchema';
import { messages } from '@/i18n/messages';

// Functions, as in authSchema, so the form speaks the language of the moment it is checked.
const errors = () => messages().changePassword.errors;

// Current has no minimum, because accounts made outside the app may have shorter passwords.
export const changePasswordSchema = z
  .object({
    current: z.string().min(1, { error: () => errors().currentMissing }),
    next: password,
    confirm: z.string().min(1, { error: () => errors().confirmMissing }),
  })
  .refine((values) => values.next !== values.current, {
    path: ['next'],
    error: () => errors().unchanged,
  })
  .refine((values) => values.confirm === values.next, {
    path: ['confirm'],
    error: () => errors().mismatch,
  });

export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

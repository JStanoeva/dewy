import { z } from 'zod';

import { password } from '@/features/auth/schemas/authSchema';

// Current has no minimum, because accounts made outside the app may have shorter passwords.
export const changePasswordSchema = z
  .object({
    current: z.string().min(1, 'Enter your current password'),
    next: password,
    confirm: z.string().min(1, 'Type your new password again'),
  })
  .refine((values) => values.next !== values.current, {
    path: ['next'],
    error: "That's your current password. Pick a new one.",
  })
  .refine((values) => values.confirm === values.next, {
    path: ['confirm'],
    error: "These passwords don't match",
  });

export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

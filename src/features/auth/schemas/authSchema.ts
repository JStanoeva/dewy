import { z } from 'zod';

import { messages } from '@/i18n/messages';

// The errors are functions, so a form speaks the language of the moment it is checked.
const errors = () => messages().auth.errors;

const email = z
  .string()
  .trim()
  .min(1, { error: () => errors().emailMissing })
  .pipe(z.email({ error: () => errors().emailInvalid }));

// Shared with Settings' Edit name and Change password, so an account's rules stay the same everywhere.
export const displayName = z
  .string()
  .trim()
  .min(1, { error: () => errors().nameMissing })
  .max(40, { error: () => errors().nameTooLong });

export const password = z
  .string()
  .min(1, { error: () => errors().newPasswordMissing })
  .min(8, { error: () => errors().passwordTooShort })
  // Supabase caps passwords at 72 bytes, so any character outside plain ASCII takes more than one.
  .refine((value) => new TextEncoder().encode(value).length <= 72, {
    error: () => errors().passwordTooLong,
  });

export const signUpSchema = z.object({
  name: displayName,
  email,
  password,
});

// Log-in keeps the name key so both modes share one form; its value is ignored.
export const logInSchema = z.object({
  name: z.string(),
  email,
  password: z.string().min(1, { error: () => errors().passwordMissing }),
});

export type AuthFormValues = z.infer<typeof signUpSchema>;

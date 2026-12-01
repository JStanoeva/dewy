import { z } from 'zod';

import { displayName } from '@/features/auth/schemas/authSchema';

export const editNameSchema = z.object({
  name: displayName,
});

export type EditNameValues = z.infer<typeof editNameSchema>;

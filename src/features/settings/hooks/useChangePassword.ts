import { useMutation } from '@tanstack/react-query';

import { changePassword } from '@/features/auth/services/authService';

// The session stays on this phone, so no cached data changes.
export function useChangePassword() {
  return useMutation({
    mutationFn: changePassword,
    // Drops the typed passwords, kept in the mutation's variables, once the screen has closed and the change has settled.
    gcTime: 0,
  });
}

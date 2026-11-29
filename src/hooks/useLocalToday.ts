import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { todayLocalDate, type LocalDate } from '@/utils/localDate';

// The local calendar date (not the 05:00 ritual day), re-read on every return to the foreground, as it can resume on a later day.
export function useLocalToday(): LocalDate {
  const [date, setDate] = useState(() => todayLocalDate());

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setDate(todayLocalDate());
      }
    });
    return () => subscription.remove();
  }, []);

  return date;
}

const shortMonths = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const longMonths = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// Months count from 1 and weekdays are ISO, Monday = 1; spelled out by hand so every device prints the same names.
export const en = {
  common: {
    ok: 'OK',
    cancel: 'Cancel',
  },
  dates: {
    weekdays,
    weekdayLetters: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    // One letter where it is unambiguous, two where T and S would be.
    weekdayChips: ['M', 'Tu', 'W', 'Th', 'F', 'Sa', 'Su'],
    full: (day: number, month: number, year: number) => `${day} ${shortMonths[month - 1]} ${year}`,
    dayMonth: (day: number, month: number) => `${day} ${shortMonths[month - 1]}`,
    monthYear: (month: number, year: number) => `${shortMonths[month - 1]} ${year}`,
    weekdayDayMonth: (weekday: number, day: number, month: number) =>
      `${weekdays[weekday - 1]} · ${day} ${longMonths[month - 1]}`,
  },
  durations: {
    days: (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`,
    weeks: (count: number) => `${count} ${count === 1 ? 'week' : 'weeks'}`,
    months: (count: number) => `${count} ${count === 1 ? 'month' : 'months'}`,
  },
  reminders: {
    channelName: 'Reminders',
    morningTitle: 'Morning ritual',
    morningBody: 'Your morning steps are ready when you are.',
    eveningTitle: 'Evening ritual',
    eveningBody: 'Time to wind down with your evening steps.',
    expiryTitle: (product: string, lead: string) => `${product} expires in ${lead}`,
    expiryBody: (date: string) => `Best used by ${date}.`,
  },
};

export type Messages = typeof en;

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

// A message with *stars* is drawn by MarkedText, which gives the words between them their own style.
export const en = {
  common: {
    ok: 'OK',
    cancel: 'Cancel',
    close: 'Close',
    back: 'Back',
    loading: 'Loading',
    tryAgain: 'Try again',
    tryingAgain: 'Trying again',
    errorTitle: 'Something went wrong',
    unknownError: 'Something went wrong. Please try again.',
    checkConnection: 'Check your connection and try again.',
    screenFailed: "Dewy couldn't show this screen.",
    addProduct: 'Add a product',
    opensCalendar: 'Opens a calendar',
  },
  tabs: {
    today: 'Today',
    shelf: 'Shelf',
    routines: 'Routines',
    me: 'Me',
  },
  periods: {
    morning: 'Morning',
    evening: 'Evening',
  },
  // Months count from 1 and weekdays are ISO, Monday = 1; spelled out by hand so every device prints the same names.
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
  auth: {
    tagline: 'Your skincare ritual, beautifully kept.',
    signUpTitle: 'Begin your ritual',
    logInTitle: 'Welcome back',
    signUp: 'Sign up',
    logIn: 'Log in',
    createAccount: 'Create account',
    name: 'Your name',
    namePlaceholder: 'What should we call you?',
    email: 'Email',
    password: 'Password',
    newPasswordPlaceholder: 'At least 8 characters',
    passwordPlaceholder: 'Your password',
    showPassword: 'Show password',
    errors: {
      nameMissing: 'Tell us what to call you',
      nameTooLong: 'Keep your name to 40 characters or fewer',
      emailMissing: 'Enter your email',
      emailInvalid: 'Enter a valid email address',
      emailTaken: 'This email already has an account. Log in instead.',
      passwordMissing: 'Enter your password',
      newPasswordMissing: 'Choose a password',
      passwordTooShort: 'Use at least 8 characters',
      passwordTooLong:
        'Use 72 characters or fewer (accents, emoji and non-Latin letters count extra)',
      passwordWeak: 'That password is too easy to guess. Try another.',
      passwordUnchanged: "That's already your password. Pick a new one.",
      currentPasswordWrong: "That's not your current password",
      logInWrong: "That email and password don't match. Try again.",
      tooManyTries: 'Too many tries. Wait a minute, then try again.',
      unreachable: "We couldn't reach Dewy. Check your connection and try again.",
      passwordMaybeChanged:
        "We couldn't reach Dewy, so your password may already be changed. If your current one stops working, log in with the new one.",
    },
  },
  onboarding: {
    progress: (step: number, count: number) => `Step ${step} of ${count}`,
    skip: 'Skip',
    continue: 'Continue',
    loadFailed: "We couldn't load your products. Check your connection and try again.",
    skipFailed: "Couldn't reach Dewy. Check your connection and try again.",
    shelf: {
      kicker: 'Step 1 of 3 · Your shelf',
      title: 'Start your *shelf*',
      subline: 'Add the products you use most. Next, Dewy drafts your rituals from them.',
      addAnother: 'Add another product',
      addHint: 'Snap a photo or pick its packaging',
      added: 'Products added',
      remove: (product: string) => `Remove ${product}`,
      removeFailed: (product: string) => `Couldn't remove ${product}`,
      empty:
        "Most rituals start with a *cleanser*, a *moisturizer* and *SPF*. Add those first and we'll take it from there.",
      skipForNow: 'Skip for now',
    },
    rituals: {
      kicker: 'Step 2 of 3 · Your rituals',
      title: 'Your first *rituals*',
      subline:
        "Dewy placed each product for you. Flip anything that's off, and fine-tune days and order later.",
      products: 'Your products',
      shelfOnly: 'Stays on your shelf only',
      inMorning: (product: string) => `${product}, morning ritual`,
      inEvening: (product: string) => `${product}, evening ritual`,
      summary: 'Your rituals',
      nothingYet: 'nothing yet',
    },
    nudges: {
      kicker: 'Step 3 of 3 · Your nudges',
      title: 'When should we *nudge* you?',
      saveFailed: "We couldn't save your rituals. Check your connection and try again.",
      start: 'Start my ritual',
    },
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

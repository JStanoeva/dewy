import type { Messages } from './en';

const shortMonths = [
  'ян.',
  'февр.',
  'март',
  'апр.',
  'май',
  'юни',
  'юли',
  'авг.',
  'септ.',
  'окт.',
  'ноем.',
  'дек.',
];

const longMonths = [
  'януари',
  'февруари',
  'март',
  'април',
  'май',
  'юни',
  'юли',
  'август',
  'септември',
  'октомври',
  'ноември',
  'декември',
];

const weekdays = ['понеделник', 'вторник', 'сряда', 'четвъртък', 'петък', 'събота', 'неделя'];

// Two letters everywhere, since П and С would each stand for two days.
const shortWeekdays = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'];

export const bg: Messages = {
  common: {
    ok: 'ОК',
    cancel: 'Отказ',
    close: 'Затвори',
    back: 'Назад',
    loading: 'Зареждане',
    tryAgain: 'Опитай пак',
    tryingAgain: 'Опитваме пак',
    errorTitle: 'Нещо се обърка',
    unknownError: 'Нещо се обърка. Опитай пак.',
    checkConnection: 'Провери интернет връзката си и опитай пак.',
    screenFailed: 'Dewy не успя да покаже този екран.',
    addProduct: 'Добави продукт',
    opensCalendar: 'Отваря календар',
  },
  tabs: {
    today: 'Днес',
    shelf: 'Рафт',
    routines: 'Ритуали',
    me: 'Профил',
  },
  periods: {
    morning: 'Сутрин',
    evening: 'Вечер',
  },
  dates: {
    weekdays,
    weekdayLetters: shortWeekdays,
    weekdayChips: shortWeekdays,
    // No-break spaces keep a day with its month, and a year with its "г.", when a narrow line wraps.
    full: (day, month, year) => `${day}\u00A0${shortMonths[month - 1]} ${year}\u00A0г.`,
    dayMonth: (day, month) => `${day}\u00A0${longMonths[month - 1]}`,
    monthYear: (month, year) => `${longMonths[month - 1]} ${year}\u00A0г.`,
    weekdayDayMonth: (weekday, day, month) =>
      `${weekdays[weekday - 1]} · ${day}\u00A0${longMonths[month - 1]}`,
  },
  durations: {
    days: (count) => `${count} ${count === 1 ? 'ден' : 'дни'}`,
    weeks: (count) => `${count} ${count === 1 ? 'седмица' : 'седмици'}`,
    months: (count) => `${count} ${count === 1 ? 'месец' : 'месеца'}`,
  },
  auth: {
    // The no-break space keeps the first line clear of the ring drawn beside it.
    tagline: 'Красив ритуал за\u00A0твоята кожа.',
    signUpTitle: 'Започни своя ритуал',
    logInTitle: 'Здравей отново',
    signUp: 'Регистрация',
    logIn: 'Вход',
    createAccount: 'Регистрация',
    name: 'Твоето име',
    namePlaceholder: 'Как да те наричаме?',
    email: 'Имейл',
    password: 'Парола',
    newPasswordPlaceholder: 'Поне 8 знака',
    passwordPlaceholder: 'Твоята парола',
    showPassword: 'Покажи паролата',
    errors: {
      nameMissing: 'Кажи ни как да те наричаме',
      nameTooLong: 'Името може да е до 40 знака',
      emailMissing: 'Въведи имейла си',
      emailInvalid: 'Въведи валиден имейл адрес',
      emailTaken: 'Вече има акаунт с този имейл. Влез с него.',
      passwordMissing: 'Въведи паролата си',
      newPasswordMissing: 'Избери парола',
      passwordTooShort: 'Използвай поне 8 знака',
      passwordTooLong:
        'Използвай най-много 72 знака (емоджи или буква на кирилица се брои за повече от един)',
      passwordWeak: 'Тази парола се отгатва твърде лесно. Избери друга.',
      passwordUnchanged: 'Това е текущата ти парола. Избери нова.',
      currentPasswordWrong: 'Това не е текущата ти парола',
      logInWrong: 'Грешен имейл или парола. Опитай пак.',
      tooManyTries: 'Твърде много опити. Изчакай минута и опитай пак.',
      unreachable: 'Не успяхме да се свържем с Dewy. Провери интернет връзката си и опитай пак.',
      passwordMaybeChanged:
        'Не успяхме да се свържем с Dewy и не знаем дали паролата ти вече е сменена. Ако текущата спре да работи, влез с новата.',
    },
  },
  onboarding: {
    progress: (step, count) => `Стъпка ${step} от ${count}`,
    skip: 'Пропусни',
    continue: 'Продължи',
    loadFailed: 'Не успяхме да заредим продуктите ти. Провери интернет връзката си и опитай пак.',
    skipFailed: 'Не успяхме да се свържем с Dewy. Провери интернет връзката си и опитай пак.',
    shelf: {
      kicker: 'Стъпка 1 от 3 · Твоят рафт',
      title: 'Напълни *рафта* си',
      subline:
        'Добави продуктите, които ползваш най-често. После Dewy ще състави от тях ритуалите ти.',
      addAnother: 'Добави още един продукт',
      addHint: 'Снимай го или избери опаковка',
      added: 'Добавени продукти',
      remove: (product) => `Премахни „${product}“`,
      removeFailed: (product) => `Не успяхме да премахнем „${product}“`,
      empty:
        'Повечето ритуали започват с *почистване*, *крем* и *SPF*. Добави първо тези продукти, а ние ще се погрижим за останалото.',
      skipForNow: 'Пропусни засега',
    },
    rituals: {
      kicker: 'Стъпка 2 от 3 · Твоите ритуали',
      title: 'Първите ти *ритуали*',
      subline:
        'Dewy избра място за всеки продукт. Ако някое не ти допада, промени го. Дните и реда ще нагласиш по-късно.',
      products: 'Твоите продукти',
      shelfOnly: 'Остава само на рафта',
      inMorning: (product) => `${product}, сутрешен ритуал`,
      inEvening: (product) => `${product}, вечерен ритуал`,
      summary: 'Твоите ритуали',
      nothingYet: 'засега нищо',
    },
    nudges: {
      kicker: 'Стъпка 3 от 3 · Твоите напомняния',
      title: 'Кога да ти *напомняме*?',
      saveFailed: 'Не успяхме да запазим ритуалите ти. Провери интернет връзката си и опитай пак.',
      start: 'Започни ритуала',
    },
  },
  reminders: {
    channelName: 'Напомняния',
    morningTitle: 'Сутрешен ритуал',
    morningBody: 'Сутрешните ти стъпки те очакват.',
    eveningTitle: 'Вечерен ритуал',
    eveningBody: 'Време е да се отпуснеш с вечерните си стъпки.',
    expiryTitle: (product, lead) => `„${product}“ изтича след ${lead}`,
    expiryBody: (date) => `Използвай до ${date}.`,
  },
};

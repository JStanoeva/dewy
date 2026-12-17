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

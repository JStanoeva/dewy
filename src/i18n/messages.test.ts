import { bg } from './bg';
import { en } from './en';

type Entry = { path: string; text: string };

// Every text in a dictionary; a message that takes values is filled with ones, so no list is read past its end.
function texts(value: unknown, path: string): Entry[] {
  if (typeof value === 'string') {
    return [{ path, text: value }];
  }
  if (typeof value === 'function') {
    return [{ path, text: String(value(...Array<number>(value.length).fill(1))) }];
  }
  return Object.entries(value as object).flatMap(([key, child]) => texts(child, `${path}.${key}`));
}

const english = texts(en, 'messages');
const bulgarian = texts(bg, 'messages');

describe('the dictionaries', () => {
  it('say the same things, down to the length of each list', () => {
    expect(bulgarian.map((entry) => entry.path)).toEqual(english.map((entry) => entry.path));
  });

  it.each([
    ['English', english],
    ['Bulgarian', bulgarian],
  ])('leave no %s message empty or half filled', (_language, entries) => {
    const broken = entries.filter(({ text }) => !text.trim() || text.includes('undefined'));
    expect(broken).toEqual([]);
  });

  it('write every Bulgarian message in Cyrillic', () => {
    expect(bulgarian.filter(({ text }) => !/[а-я]/i.test(text))).toEqual([]);
  });

  it('mark the same number of styled parts, each one closed', () => {
    const stars = (entries: Entry[]) =>
      entries
        .map(({ path, text }) => ({ path, stars: text.split('*').length - 1 }))
        .filter((entry) => entry.stars > 0);
    expect(stars(bulgarian)).toEqual(stars(english));
    expect(stars(english).filter((entry) => entry.stars % 2 === 1)).toEqual([]);
  });
});

describe('counts', () => {
  const counts = [0, 1, 2, 5, 21];

  it('are plural in English for everything but 1', () => {
    expect(counts.map(en.durations.days)).toEqual([
      '0 days',
      '1 day',
      '2 days',
      '5 days',
      '21 days',
    ]);
    expect(counts.map(en.durations.weeks)).toEqual([
      '0 weeks',
      '1 week',
      '2 weeks',
      '5 weeks',
      '21 weeks',
    ]);
    expect(counts.map(en.durations.months)).toEqual([
      '0 months',
      '1 month',
      '2 months',
      '5 months',
      '21 months',
    ]);
  });

  it('are plural in English for the steps and the waits too', () => {
    expect(counts.map((count) => en.routines.meta(count, 5).split(' · ')[0])).toEqual([
      '0 steps',
      '1 step',
      '2 steps',
      '5 steps',
      '21 steps',
    ]);
    expect([1, 2, 5, 21].map(en.stepForm.waitLabel)).toEqual([
      'Wait 1 minute',
      'Wait 2 minutes',
      'Wait 5 minutes',
      'Wait 21 minutes',
    ]);
  });

  it('are plural in Bulgarian for the steps and the waits too', () => {
    expect(counts.map((count) => bg.routines.meta(count, 5).split(' · ')[0])).toEqual([
      '0 стъпки',
      '1 стъпка',
      '2 стъпки',
      '5 стъпки',
      '21 стъпки',
    ]);
    expect([1, 2, 5, 21].map(bg.stepForm.waitLabel)).toEqual([
      'Изчакване 1 минута',
      'Изчакване 2 минути',
      'Изчакване 5 минути',
      'Изчакване 21 минути',
    ]);
  });

  it('are plural in Bulgarian for everything but 1, 21 included', () => {
    expect(counts.map(bg.durations.days)).toEqual(['0 дни', '1 ден', '2 дни', '5 дни', '21 дни']);
    expect(counts.map(bg.durations.weeks)).toEqual([
      '0 седмици',
      '1 седмица',
      '2 седмици',
      '5 седмици',
      '21 седмици',
    ]);
    expect(counts.map(bg.durations.months)).toEqual([
      '0 месеца',
      '1 месец',
      '2 месеца',
      '5 месеца',
      '21 месеца',
    ]);
  });
});

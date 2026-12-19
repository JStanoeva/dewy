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

  it('write every Bulgarian message in Cyrillic, except the names that stay in Latin', () => {
    const latin = bulgarian.filter(({ text }) => !/[а-я]/i.test(text));
    expect(latin.map((entry) => entry.path)).toEqual([
      'messages.categories.spf',
      'messages.actives.acids',
      'messages.settings.themes.auto',
    ]);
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

  it('are plural in English for the shelf, the uses and the shelf life too', () => {
    expect([1, 21].map(en.shelf.products)).toEqual(['1 product', '21 products']);
    expect([1, 21].map(en.shelf.needAttention)).toEqual([
      '1 product needs attention',
      '21 products need attention',
    ]);
    expect([1, 21].map(en.shelf.wished)).toEqual([
      '1 product you have your eye on',
      '21 products you have your eye on',
    ]);
    expect([0, 1, 21].map(en.amount.usesLeft)).toEqual([
      '≈ 0 uses left',
      '≈ 1 use left',
      '≈ 21 uses left',
    ]);
    expect([1, 12].map(en.shelfLife.monthsLeft)).toEqual(['1 month left', '12 months left']);
  });

  it('are plural in Bulgarian for the shelf, the uses and the shelf life too', () => {
    expect(counts.map(bg.shelf.products)).toEqual([
      '0 продукта',
      '1 продукт',
      '2 продукта',
      '5 продукта',
      '21 продукта',
    ]);
    expect([1, 21].map(bg.shelf.needAttention)).toEqual([
      '1 продукт за внимание',
      '21 продукта за внимание',
    ]);
    expect([1, 21].map(bg.shelf.wished)).toEqual([
      '1 продукт, който искаш',
      '21 продукта, които искаш',
    ]);
    expect([1, 21].map(bg.shelf.expiring)).toEqual(['1 изтича', '21 изтичат']);
    expect([0, 1, 21].map(bg.amount.usesLeft)).toEqual([
      'Остават ≈\u00A00\u00A0употреби',
      'Остава ≈\u00A01\u00A0употреба',
      'Остават ≈\u00A021\u00A0употреби',
    ]);
    expect([1, 12].map(bg.shelfLife.monthsLeft)).toEqual([
      'Остава 1\u00A0месец',
      'Остават 12\u00A0месеца',
    ]);
  });

  it('are plural for the streak and the tile that needs attention', () => {
    expect(counts.map(en.streak.days)).toEqual([
      '0 *days*',
      '1 *day*',
      '2 *days*',
      '5 *days*',
      '21 *days*',
    ]);
    expect(counts.map(bg.streak.days)).toEqual([
      '0\u00A0*дни*',
      '1\u00A0*ден*',
      '2\u00A0*дни*',
      '5\u00A0*дни*',
      '21\u00A0*дни*',
    ]);
    expect([0, 1, 21].map(en.profile.needAttention)).toEqual([
      'need attention',
      'needs attention',
      'need attention',
    ]);
  });

  it('write the ml of a use with a decimal comma in Bulgarian', () => {
    expect(bg.amount.typicalUse(0.3, '')).toContain(' 0,3\u00A0мл.');
    expect(bg.amount.typicalUse(2, '')).toContain(' 2\u00A0мл.');
  });

  it('are plural in Bulgarian for everything but 1, 21 included', () => {
    expect(counts.map(bg.durations.days)).toEqual([
      '0\u00A0дни',
      '1\u00A0ден',
      '2\u00A0дни',
      '5\u00A0дни',
      '21\u00A0дни',
    ]);
    expect(counts.map(bg.durations.weeks)).toEqual([
      '0\u00A0седмици',
      '1\u00A0седмица',
      '2\u00A0седмици',
      '5\u00A0седмици',
      '21\u00A0седмици',
    ]);
    expect(counts.map(bg.durations.months)).toEqual([
      '0\u00A0месеца',
      '1\u00A0месец',
      '2\u00A0месеца',
      '5\u00A0месеца',
      '21\u00A0месеца',
    ]);
  });
});

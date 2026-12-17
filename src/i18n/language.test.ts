import { parseLanguagePick, resolveLanguage } from './language';

describe('parseLanguagePick', () => {
  it('keeps a known pick and reads anything else as the phone’s language', () => {
    expect(parseLanguagePick('bg')).toBe('bg');
    expect(parseLanguagePick('en')).toBe('en');
    expect(parseLanguagePick('de')).toBe('system');
    expect(parseLanguagePick(null)).toBe('system');
  });
});

describe('resolveLanguage', () => {
  it('follows the pick whatever the phone speaks', () => {
    expect(resolveLanguage('en', ['bg'])).toBe('en');
    expect(resolveLanguage('bg', ['en'])).toBe('bg');
  });

  it('takes the first phone language Dewy speaks', () => {
    expect(resolveLanguage('system', ['bg', 'en'])).toBe('bg');
    expect(resolveLanguage('system', ['en', 'bg'])).toBe('en');
    expect(resolveLanguage('system', ['de', 'bg', 'en'])).toBe('bg');
  });

  it('falls back to English', () => {
    expect(resolveLanguage('system', ['de', null])).toBe('en');
    expect(resolveLanguage('system', [])).toBe('en');
  });
});

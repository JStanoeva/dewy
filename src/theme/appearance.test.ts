import { parseAppearance, resolvePalette } from './appearance';
import { getClockPeriod } from './period';

function clockAt(hour: number, minute: number) {
  return getClockPeriod(new Date(2026, 11, 2, hour, minute));
}

describe('parseAppearance', () => {
  it('keeps the four stored values', () => {
    expect(parseAppearance('auto')).toBe('auto');
    expect(parseAppearance('light')).toBe('light');
    expect(parseAppearance('dark')).toBe('dark');
    expect(parseAppearance('system')).toBe('system');
  });

  it('counts anything else as Dewy', () => {
    for (const value of ['sepia', '', 'Dark', null, undefined, 3]) {
      expect(parseAppearance(value)).toBe('auto');
    }
  });
});

describe('resolvePalette', () => {
  it('follows the clock for Dewy, at the 5:00 and 17:00 edges', () => {
    expect(resolvePalette('auto', clockAt(4, 59), null)).toBe('evening');
    expect(resolvePalette('auto', clockAt(5, 0), null)).toBe('morning');
    expect(resolvePalette('auto', clockAt(16, 59), 'dark')).toBe('morning');
    expect(resolvePalette('auto', clockAt(17, 0), 'light')).toBe('evening');
  });

  it('keeps Light and Dark all day, whatever the phone does', () => {
    for (const clock of ['morning', 'evening'] as const) {
      for (const scheme of ['light', 'dark', null] as const) {
        expect(resolvePalette('light', clock, scheme)).toBe('morning');
        expect(resolvePalette('dark', clock, scheme)).toBe('evening');
      }
    }
  });

  it("follows the phone's dark mode for System, with no answer counting as light", () => {
    for (const clock of ['morning', 'evening'] as const) {
      expect(resolvePalette('system', clock, 'dark')).toBe('evening');
      expect(resolvePalette('system', clock, 'light')).toBe('morning');
      expect(resolvePalette('system', clock, null)).toBe('morning');
    }
  });
});

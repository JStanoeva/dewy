import {
  expiryLeadDays,
  leadOptionLabel,
  lowUsesThresholds,
  usesOptionLabel,
} from '@/features/reminders/constants';
import { bg } from '@/i18n/bg';
import { en } from '@/i18n/en';

describe('the option tiles', () => {
  it('name the lead times, in days in Bulgarian', () => {
    expect(expiryLeadDays.map((days) => leadOptionLabel(days, en, 'en'))).toEqual([
      '3 days',
      '1 week',
      '2 weeks',
      '1 month',
    ]);
    expect(expiryLeadDays.map((days) => leadOptionLabel(days, bg, 'bg'))).toEqual([
      '3\u00A0дни',
      '7\u00A0дни',
      '14\u00A0дни',
      '30\u00A0дни',
    ]);
  });

  it('name the uses, as a number in Bulgarian', () => {
    expect(lowUsesThresholds.map((uses) => usesOptionLabel(uses, en, 'en'))).toEqual([
      '3 uses',
      '5 uses',
      '10 uses',
      '20 uses',
    ]);
    expect(lowUsesThresholds.map((uses) => usesOptionLabel(uses, bg, 'bg'))).toEqual([
      '3',
      '5',
      '10',
      '20',
    ]);
  });
});

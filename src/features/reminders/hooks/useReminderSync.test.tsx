import { render } from '@testing-library/react-native';

import { useReminderSync } from '@/features/reminders/hooks/useReminderSync';
import { applyReminderPlan } from '@/features/reminders/services/notificationService';
import type { Language } from '@/i18n/language';
import { LanguageContext } from '@/i18n/useMessages';

const mockProfile = {
  morningReminderEnabled: false,
  morningReminderTime: '08:00:00',
  eveningReminderEnabled: false,
  eveningReminderTime: '21:30:00',
  expiryAlertsEnabled: false,
  expiryLeadDays: 14,
};
const mockProducts: never[] = [];

jest.mock('@/features/profile/hooks/useProfile', () => ({
  useProfile: () => ({ data: mockProfile }),
}));
jest.mock('@/features/products/hooks/useProducts', () => ({
  useProducts: () => ({ data: mockProducts }),
}));
jest.mock('@/features/reminders/services/notificationService', () => ({
  applyReminderPlan: jest.fn(),
}));

const mockApply = jest.mocked(applyReminderPlan);

function Sync() {
  useReminderSync();
  return null;
}

function inLanguage(language: Language) {
  return (
    <LanguageContext
      value={{ language, pick: language, phoneLanguage: 'en', setLanguage: () => undefined }}
    >
      <Sync />
    </LanguageContext>
  );
}

beforeEach(() => {
  mockApply.mockReset();
  mockApply.mockResolvedValue(undefined);
  mockProfile.morningReminderEnabled = false;
});

describe('useReminderSync', () => {
  it('applies again after a language switch even while every nudge is off', async () => {
    const view = await render(inLanguage('en'));
    await view.rerender(inLanguage('en'));
    expect(mockApply).toHaveBeenCalledTimes(1);

    await view.rerender(inLanguage('bg'));
    expect(mockApply).toHaveBeenCalledTimes(2);
    expect(mockApply).toHaveBeenLastCalledWith([]);
  });

  it('plans in the language on screen', async () => {
    mockProfile.morningReminderEnabled = true;
    const view = await render(inLanguage('en'));
    expect(mockApply.mock.lastCall?.[0][0].content.title).toBe('Morning ritual');

    await view.rerender(inLanguage('bg'));
    expect(mockApply.mock.lastCall?.[0][0].content.title).toBe('Сутрешен ритуал');
  });
});

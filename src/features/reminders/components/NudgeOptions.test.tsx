import { render, screen, userEvent } from '@testing-library/react-native';

import { NudgeOptions } from '@/features/reminders/components/NudgeOptions';

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning }) };
});

const times = ['07:00', '07:30', '08:00', '08:30'] as const;

describe('NudgeOptions', () => {
  it('picks another option, and ignores a tap on the one already picked', async () => {
    const user = userEvent.setup();
    const onPick = jest.fn();
    await render(
      <NudgeOptions
        label="Morning reminder time"
        options={times}
        value="07:30"
        optionLabel={(time) => time}
        disabled={false}
        onPick={onPick}
      />,
    );

    await user.press(screen.getByText('07:30'));
    expect(onPick).not.toHaveBeenCalled();

    await user.press(screen.getByText('08:00'));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('08:00');
  });
});

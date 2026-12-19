import { render, screen, userEvent } from '@testing-library/react-native';

import { NudgeOptions } from '@/features/reminders/components/NudgeOptions';
import { bg } from '@/i18n/bg';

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

  it('reads out the whole option where the tile shows only a number', async () => {
    await render(
      <NudgeOptions
        label="При колко оставащи употреби да ти напомним"
        options={[3, 5]}
        value={5}
        optionLabel={String}
        spokenOption={bg.amount.uses}
        disabled={false}
        onPick={jest.fn()}
      />,
    );

    expect(screen.getByLabelText('3\u00A0употреби')).toHaveTextContent('3');
    expect(screen.getByLabelText('5\u00A0употреби')).toHaveTextContent('5');
  });
});

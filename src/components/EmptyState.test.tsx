import { render, screen, userEvent } from '@testing-library/react-native';

import { EmptyState } from '@/components/EmptyState';

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning }) };
});

describe('EmptyState', () => {
  it('shows its title, message and CTA, and calls the handler on press', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();
    await render(
      <EmptyState
        title="Your shelf is empty"
        message="Add the products you own to start a ritual."
        action={{ label: 'Add a product', onPress }}
      />,
    );

    expect(screen.getByText('Your shelf is empty')).toBeOnTheScreen();
    expect(screen.getByText('Add the products you own to start a ritual.')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Add a product' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws no button without an action', async () => {
    await render(<EmptyState title="Nothing here" message="Nothing to show yet." />);

    expect(screen.getByText('Nothing here')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });
});

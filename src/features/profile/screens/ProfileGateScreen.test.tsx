import { act, render, screen, userEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert } from 'react-native';

import { signOut } from '@/features/auth/services/authService';
import { ProfileGateScreen } from '@/features/profile/screens/ProfileGateScreen';

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning }) };
});
// Screen draws the system bars through native modules; only the gate's own content is under test.
jest.mock('@/components/Screen', () => ({
  Screen: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('@/features/auth/services/authService', () => ({ signOut: jest.fn() }));
jest.mock('@/features/profile/hooks/useProfile', () => ({
  useProfile: () => ({ isError: true, isFetching: false, refetch: jest.fn() }),
}));

const mockSignOut = jest.mocked(signOut);

function logOutButton() {
  return screen.getByRole('button', { name: 'Log out' });
}

beforeEach(() => {
  mockSignOut.mockReset();
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ProfileGateScreen', () => {
  it('frees Log out and says so after a failed logout', async () => {
    const user = userEvent.setup();
    mockSignOut.mockRejectedValue(new Error('The keystore is unavailable'));
    await render(<ProfileGateScreen />);

    await user.press(logOutButton());

    expect(Alert.alert).toHaveBeenCalledWith("Couldn't log out", 'Please try again.', [
      { text: 'OK' },
    ]);
    expect(logOutButton()).toBeEnabled();
  });

  it('stays busy and ignores taps while the logout runs, and never stays busy after it', async () => {
    const user = userEvent.setup();
    let finish: () => void = () => undefined;
    mockSignOut.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    await render(<ProfileGateScreen />);

    await user.press(logOutButton());
    expect(logOutButton()).toBeBusy();
    expect(logOutButton()).toBeDisabled();
    await user.press(logOutButton());
    expect(mockSignOut).toHaveBeenCalledTimes(1);

    await act(async () => finish());
    expect(logOutButton()).not.toBeBusy();
    expect(logOutButton()).toBeEnabled();
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});

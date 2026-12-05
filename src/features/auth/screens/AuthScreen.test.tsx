import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthScreen } from '@/features/auth/screens/AuthScreen';
import { getAuthErrorFeedback, signIn, signUp } from '@/features/auth/services/authService';

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning, paletteName: 'morning' }) };
});
// Under Jest expo-font can't resolve the expo-asset nested inside expo, so the eye icon is stubbed.
jest.mock('@expo/vector-icons/Feather', () => ({ __esModule: true, default: () => null }));
jest.mock('@/features/auth/services/authService', () => ({
  getAuthErrorFeedback: jest.fn(),
  signIn: jest.fn(),
  signUp: jest.fn(),
}));

const mockSignUp = jest.mocked(signUp);
const mockSignIn = jest.mocked(signIn);
const mockGetAuthErrorFeedback = jest.mocked(getAuthErrorFeedback);

const metrics = {
  frame: { x: 0, y: 0, width: 360, height: 760 },
  insets: { top: 24, left: 0, right: 0, bottom: 0 },
};

function SafeArea({ children }: { children: ReactNode }) {
  return <SafeAreaProvider initialMetrics={metrics}>{children}</SafeAreaProvider>;
}

async function renderAuth() {
  await render(<AuthScreen />, { wrapper: SafeArea });
}

beforeEach(() => {
  mockSignUp.mockReset();
  mockSignIn.mockReset();
  mockGetAuthErrorFeedback.mockReset();
});

describe('AuthScreen', () => {
  it('shows every sign-up field error on an empty submit and sends nothing', async () => {
    const user = userEvent.setup();
    await renderAuth();

    await user.press(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Tell us what to call you')).toBeOnTheScreen();
    expect(screen.getByText('Enter your email')).toBeOnTheScreen();
    expect(screen.getByText('Choose a password')).toBeOnTheScreen();
    expect(mockSignUp).not.toHaveBeenCalled();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('flags a malformed email and a short password', async () => {
    const user = userEvent.setup();
    await renderAuth();

    await user.type(screen.getByLabelText('Your name'), 'Ana');
    await user.type(screen.getByLabelText('Email'), 'ana@example');
    await user.type(screen.getByLabelText('Password'), 'seven77');
    await user.press(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Enter a valid email address')).toBeOnTheScreen();
    expect(screen.getByText('Use at least 8 characters')).toBeOnTheScreen();
    expect(screen.queryByText('Tell us what to call you')).not.toBeOnTheScreen();
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it('asks only for the email and password in log-in mode', async () => {
    const user = userEvent.setup();
    await renderAuth();

    await user.press(screen.getByRole('tab', { name: 'Log in' }));
    expect(screen.queryByLabelText('Your name')).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Enter your password')).toBeOnTheScreen();
    expect(screen.getByText('Enter your email')).toBeOnTheScreen();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('clears the sign-up errors when switching to log in', async () => {
    const user = userEvent.setup();
    await renderAuth();

    await user.press(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Choose a password')).toBeOnTheScreen();

    await user.press(screen.getByRole('tab', { name: 'Log in' }));
    expect(screen.queryByText('Choose a password')).not.toBeOnTheScreen();
    expect(screen.queryByText('Enter your email')).not.toBeOnTheScreen();
  });

  it('signs up with the trimmed values once the form is valid', async () => {
    const user = userEvent.setup();
    mockSignUp.mockResolvedValue(undefined);
    await renderAuth();

    await user.type(screen.getByLabelText('Your name'), '  Ana ');
    await user.type(screen.getByLabelText('Email'), ' ana@example.com ');
    await user.type(screen.getByLabelText('Password'), 'long-enough');
    await user.press(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() =>
      expect(mockSignUp).toHaveBeenCalledWith({
        name: 'Ana',
        email: 'ana@example.com',
        password: 'long-enough',
      }),
    );
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('shows a server error that belongs to no field as an alert and lets the user retry', async () => {
    const user = userEvent.setup();
    const failure = new Error('Invalid login credentials');
    mockSignIn.mockRejectedValue(failure);
    mockGetAuthErrorFeedback.mockReturnValue({
      field: 'root',
      message: "That email and password don't match. Try again.",
    });
    await renderAuth();

    await user.press(screen.getByRole('tab', { name: 'Log in' }));
    await user.type(screen.getByLabelText('Email'), 'ana@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-pass');
    await user.press(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "That email and password don't match. Try again.",
    );
    expect(mockGetAuthErrorFeedback).toHaveBeenCalledWith(failure);

    await user.press(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(mockSignIn).toHaveBeenCalledTimes(2));
  });

  it('shows a server error aimed at the email under that field, not as an alert', async () => {
    const user = userEvent.setup();
    mockSignUp.mockRejectedValue(new Error('User already registered'));
    mockGetAuthErrorFeedback.mockReturnValue({
      field: 'email',
      message: 'This email already has an account. Log in instead.',
    });
    await renderAuth();

    await user.type(screen.getByLabelText('Your name'), 'Ana');
    await user.type(screen.getByLabelText('Email'), 'ana@example.com');
    await user.type(screen.getByLabelText('Password'), 'long-enough');
    await user.press(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByText('This email already has an account. Log in instead.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });
});

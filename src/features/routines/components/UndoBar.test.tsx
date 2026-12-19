import { fireEvent, render, screen } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { UndoBar } from '@/features/routines/components/UndoBar';

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning }) };
});
// Its only use is a layout constant; mocked so the navigator never loads.
jest.mock('@/navigation/DewyTabBar', () => ({ FAB_OVERHANG: 0 }));
// Reanimated's own mock loads the native worklets module without its Jest resolver, so stub what the bar uses.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: { View: (props: object) => <View testID="bar" {...props} /> },
    FadeIn: { duration: () => 'fade in' },
    FadeOut: { duration: () => 'fade out' },
    useReducedMotion: jest.fn(),
  };
});

const mockUseReducedMotion = jest.mocked(useReducedMotion);

it.each([
  ['fades in', false, 'fade in'],
  ['is there at once when animations are off', true, undefined],
])('%s', async (_name, reducedMotion, entering) => {
  mockUseReducedMotion.mockReturnValue(reducedMotion);

  await render(<UndoBar productName="Glow Serum" onUndo={jest.fn()} />);

  expect(screen.getByTestId('bar').props.entering).toBe(entering);
});

it('offers the step back', async () => {
  const onUndo = jest.fn();
  await render(<UndoBar productName="Glow Serum" onUndo={onUndo} />);

  await fireEvent.press(screen.getByRole('button'));

  expect(onUndo).toHaveBeenCalledTimes(1);
});

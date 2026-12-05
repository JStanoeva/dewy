import { render, screen } from '@testing-library/react-native';

import { AmountEstimateCard } from '@/features/products/components/AmountEstimateCard';

jest.mock('@/theme/ThemeProvider', () => {
  const { palettes } = jest.requireActual<typeof import('@/theme/palettes')>('@/theme/palettes');
  return { useDewyTheme: () => ({ palette: palettes.morning }) };
});

const serumBody = 'A typical serum use is about 0.3 ml. Dewy counts down as you tick it off.';

describe('AmountEstimateCard', () => {
  it('asks for the size while the Size box is empty', async () => {
    await render(<AmountEstimateCard sizeMl={null} fullness={1} category="serum" />);

    expect(screen.getByText('Not tracking the amount yet')).toBeOnTheScreen();
    expect(screen.getByText('Add the size to get a nudge before it runs out.')).toBeOnTheScreen();
  });

  it('asks for the size first on a fresh Add form with no size and no type', async () => {
    await render(<AmountEstimateCard sizeMl={null} fullness={1} category={undefined} />);

    expect(screen.getByText('Add the size to get a nudge before it runs out.')).toBeOnTheScreen();
    expect(screen.queryByText('Pick a type to estimate the uses.')).not.toBeOnTheScreen();
  });

  it('asks for a type before it can estimate', async () => {
    await render(<AmountEstimateCard sizeMl={30} fullness={1} category={undefined} />);

    expect(
      screen.getByLabelText('Not tracking the amount yet. Pick a type to estimate the uses.'),
    ).toBeOnTheScreen();
  });

  it('estimates the uses in the bottle and reads them out without the ≈ sign', async () => {
    await render(<AmountEstimateCard sizeMl={30} fullness={1} category="serum" />);

    expect(screen.getByText('≈ 100 uses left')).toBeOnTheScreen();
    expect(screen.getByText(serumBody)).toBeOnTheScreen();
    expect(screen.getByLabelText(`About 100 uses left. ${serumBody}`)).toBeOnTheScreen();
  });

  it('takes the counted uses off and scales by how full the bottle was', async () => {
    await render(<AmountEstimateCard sizeMl={30} fullness={0.5} category="serum" counted={40} />);

    expect(screen.getByText('≈ 10 uses left')).toBeOnTheScreen();
  });

  it('never estimates below zero when more uses were counted than the bottle holds', async () => {
    await render(<AmountEstimateCard sizeMl={30} fullness={1} category="serum" counted={250} />);

    expect(screen.getByText('≈ 0 uses left')).toBeOnTheScreen();
  });

  it('says "use" for a single one left', async () => {
    await render(<AmountEstimateCard sizeMl={3} fullness={1} category="mask" />);

    expect(screen.getByText('≈ 1 use left')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^About 1 use left\. /)).toBeOnTheScreen();
  });

  it('keeps SPF in capitals in the typical-use line', async () => {
    await render(<AmountEstimateCard sizeMl={50} fullness={0.5} category="spf" />);

    expect(screen.getByText('≈ 21 uses left')).toBeOnTheScreen();
    expect(
      screen.getByText('A typical SPF use is about 1.2 ml. Dewy counts down as you tick it off.'),
    ).toBeOnTheScreen();
  });

  it('shows the count loading, then failing, instead of a number', async () => {
    await render(
      <AmountEstimateCard sizeMl={30} fullness={1} category="serum" counted="counting" />,
    );
    expect(screen.getByText('Counting uses…')).toBeOnTheScreen();

    await screen.rerender(
      <AmountEstimateCard sizeMl={30} fullness={1} category="serum" counted="failed" />,
    );
    expect(screen.getByText("Couldn't count the uses right now")).toBeOnTheScreen();
    expect(screen.queryByText(/uses left/)).not.toBeOnTheScreen();
  });
});

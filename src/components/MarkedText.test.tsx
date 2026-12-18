import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { MarkedText } from '@/components/MarkedText';

const bold = { fontFamily: 'Bold' };

describe('MarkedText', () => {
  it('styles the words between stars and leaves the stars out', async () => {
    await render(
      <Text>
        <MarkedText markedStyle={bold}>Start with a *cleanser* and *SPF*. Then rest.</MarkedText>
      </Text>,
    );

    expect(screen.getByText('Start with a cleanser and SPF. Then rest.')).toBeOnTheScreen();
    expect(screen.getByText('cleanser')).toHaveStyle(bold);
    expect(screen.getByText('SPF')).toHaveStyle(bold);
  });

  it('styles a word at either end', async () => {
    await render(
      <Text>
        <MarkedText markedStyle={bold}>*Рафт* и *ритуали*</MarkedText>
      </Text>,
    );

    expect(screen.getByText('Рафт и ритуали')).toBeOnTheScreen();
    expect(screen.getByText('Рафт')).toHaveStyle(bold);
    expect(screen.getByText('ритуали')).toHaveStyle(bold);
  });
});

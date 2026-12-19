import { render, screen } from '@testing-library/react-native';
import { FlatList, Text } from 'react-native';

import { renderListScroll } from '@/components/renderListScroll';

// jest-expo replaces ScrollView with a stub that drops the flag this checks.
jest.unmock('react-native/Libraries/Components/ScrollView/ScrollView');

test('a list drawn through it never asks Android for momentum events', async () => {
  await render(
    <FlatList
      testID="list"
      data={['Toner']}
      renderItem={({ item }) => <Text>{item}</Text>}
      renderScrollComponent={renderListScroll}
    />,
  );

  expect(screen.getByText('Toner')).toBeTruthy();
  expect(screen.getByTestId('list').props.sendMomentumEvents).toBe(false);
});

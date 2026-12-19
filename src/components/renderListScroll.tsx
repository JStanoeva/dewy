import { ScrollView, type ScrollViewProps } from 'react-native';

// Android can miss the end of a fling's momentum (React Native 0.88), and a list waiting for it ignores every tap.
export function renderListScroll(props: ScrollViewProps) {
  return (
    <ScrollView {...props} onMomentumScrollBegin={undefined} onMomentumScrollEnd={undefined} />
  );
}

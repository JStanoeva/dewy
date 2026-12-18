import { Text, type TextStyle } from 'react-native';

type MarkedTextProps = {
  children: string;
  markedStyle: TextStyle;
};

// Goes inside the <Text> that sets the base style; fixed words only, since a typed * would count as a mark.
export function MarkedText({ children, markedStyle }: MarkedTextProps) {
  return children.split('*').map((part, index) =>
    index % 2 === 0 ? (
      part
    ) : (
      <Text key={index} style={markedStyle}>
        {part}
      </Text>
    ),
  );
}

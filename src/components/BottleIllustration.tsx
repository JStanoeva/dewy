import { StyleSheet, Text, View } from 'react-native';

import type { BottlePaint } from '@/theme/bottleColors';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';

export type BottleShape = 'dropper' | 'pump' | 'jar' | 'tube' | 'spray';

type Part = {
  width: number;
  height: number;
  radii: readonly [number, number, number, number];
  color: 'cap' | 'body';
};

// Artboard parts from top to bottom; radii run top-left, top-right, bottom-right, bottom-left.
const shapes: Record<BottleShape, readonly Part[]> = {
  dropper: [
    { width: 12, height: 16, radii: [8, 8, 3, 3], color: 'cap' },
    { width: 22, height: 10, radii: [3, 3, 3, 3], color: 'cap' },
    { width: 38, height: 50, radii: [11, 11, 11, 11], color: 'body' },
  ],
  pump: [
    { width: 20, height: 6, radii: [3, 3, 3, 3], color: 'cap' },
    { width: 6, height: 10, radii: [1, 1, 1, 1], color: 'cap' },
    { width: 22, height: 8, radii: [3, 3, 3, 3], color: 'cap' },
    { width: 42, height: 64, radii: [12, 12, 12, 12], color: 'body' },
  ],
  jar: [
    { width: 62, height: 16, radii: [7, 7, 7, 7], color: 'cap' },
    { width: 66, height: 40, radii: [8, 8, 16, 16], color: 'body' },
  ],
  tube: [
    { width: 40, height: 6, radii: [2, 2, 2, 2], color: 'cap' },
    { width: 40, height: 66, radii: [4, 4, 14, 14], color: 'body' },
    { width: 24, height: 14, radii: [3, 3, 7, 7], color: 'cap' },
  ],
  spray: [
    { width: 24, height: 14, radii: [8, 8, 3, 3], color: 'cap' },
    { width: 30, height: 6, radii: [2, 2, 2, 2], color: 'cap' },
    { width: 40, height: 60, radii: [14, 14, 14, 14], color: 'body' },
  ],
};

// Onboarding's summary tiles (mini), step rows (tile), Packaging tiles (option), Profile's favourites (favourite), Shelf cards (card), Product details (hero).
const sizes = {
  mini: { scale: 0.28, labelRadius: 1 },
  tile: { scale: 0.4, labelRadius: 1 },
  option: { scale: 0.55, labelRadius: 2 },
  favourite: { scale: 0.65, labelRadius: 2 },
  card: { scale: 0.9, labelRadius: 3 },
  hero: { scale: 2.4, labelRadius: 6 },
} as const;

type BottleIllustrationProps = {
  shape: BottleShape;
  colors: BottlePaint;
  size: keyof typeof sizes;
  monogram?: string;
};

export function BottleIllustration({ shape, colors, size, monogram }: BottleIllustrationProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const { scale, labelRadius } = sizes[size];

  return (
    <View style={styles.stack}>
      {shapes[shape].map((part, index) => (
        <View
          key={index}
          style={[
            styles.part,
            {
              width: part.width * scale,
              height: part.height * scale,
              borderTopLeftRadius: part.radii[0] * scale,
              borderTopRightRadius: part.radii[1] * scale,
              borderBottomRightRadius: part.radii[2] * scale,
              borderBottomLeftRadius: part.radii[3] * scale,
              backgroundColor: part.color === 'body' ? colors.body : colors.cap,
            },
          ]}
        >
          {part.color === 'body' ? (
            <View
              style={[
                styles.label,
                {
                  width: part.width * scale * 0.62,
                  height: part.height * scale * 0.34,
                  borderRadius: labelRadius,
                  backgroundColor: size === 'hero' ? colors.heroLabel : colors.label,
                },
              ]}
            >
              {monogram ? (
                <Text
                  allowFontScaling={false}
                  numberOfLines={1}
                  style={[
                    styles.monogram,
                    { color: palette.plum, fontFamily: fonts.displayItalicRegular },
                  ]}
                >
                  {monogram}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    alignItems: 'center',
  },
  part: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogram: {
    overflow: 'visible',
    fontSize: 15,
  },
});

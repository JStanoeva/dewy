import { Pressable, StyleSheet, Text, View, type Insets } from 'react-native';

import { fullnessValues, type Fullness } from '@/features/products/constants';
import { useLanguage, useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fixedWidthMaxFontScale, fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';

type FullnessTilesProps = {
  // Null while no tile is picked (Edit with a saved size, and Adjust).
  value: Fullness | null;
  onChange: (value: Fullness) => void;
  // The form's tiles sit on the screen, Adjust's on the white card.
  unselectedColor: string;
  hitSlop?: Insets;
  disabled?: boolean;
};

// "How full is it?": Full, ¾, ½ and ¼.
export function FullnessTiles({
  value,
  onChange,
  unselectedColor,
  hitSlop,
  disabled = false,
}: FullnessTilesProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const { full, spoken } = useMessages().fullness;
  // "Пълна" is too wide for a tile on a 360dp screen.
  const isBulgarian = useLanguage().language === 'bg';
  const labels = { 1: full, 0.75: '¾', 0.5: '½', 0.25: '¼' };

  return (
    <View style={styles.grid}>
      {fullnessValues.map((fullness) => {
        const selected = fullness === value;
        return (
          <Pressable
            key={fullness}
            accessibilityRole="button"
            accessibilityLabel={spoken[fullness]}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            hitSlop={hitSlop}
            onPress={() => onChange(fullness)}
            style={[
              styles.tile,
              { backgroundColor: selected ? palette.rose : unselectedColor },
              disabled && styles.disabled,
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit={isBulgarian && fullness === 1}
              maxFontSizeMultiplier={fixedWidthMaxFontScale}
              style={[
                styles.label,
                {
                  color: selected ? palette.onAccent : palette.text,
                  fontFamily: fonts.bodyBold,
                  fontSize: isBulgarian ? fontSizes.meta : fontSizes.secondary,
                },
              ]}
            >
              {labels[fullness]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    gap: spacing.snug,
  },
  tile: {
    flex: 1,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.hairline,
    borderRadius: radii.tile,
  },
  disabled: {
    opacity: 0.6,
  },
  label: {
    textAlign: 'center',
  },
});

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottleIllustration, type BottleShape } from '@/components/BottleIllustration';
import { packagings } from '@/features/products/constants';
import { useLanguage, useMessages } from '@/i18n/useMessages';
import { packagingTileBottles } from '@/theme/bottleColors';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fixedWidthMaxFontScale, fontSizes, radii, spacing } from '@/theme/tokens';

type PackagingPickerProps = {
  // The lit tile: the one tapped, or the Type's bottle; null while neither is known.
  value: BottleShape | null;
  onChange: (value: BottleShape) => void;
};

export function PackagingPicker({ value, onChange }: PackagingPickerProps) {
  const { palette, paletteName } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const { language } = useLanguage();
  const unselectedBottle =
    paletteName === 'evening'
      ? packagingTileBottles.unselectedEvening
      : packagingTileBottles.unselected;

  return (
    <View style={styles.row}>
      {packagings.map((packaging) => {
        const selected = packaging === value;
        return (
          <Pressable
            key={packaging}
            accessibilityRole="button"
            accessibilityLabel={messages.productForm.packagingLabel(messages.packagings[packaging])}
            accessibilityState={{ selected }}
            onPress={() => onChange(packaging)}
            style={[
              styles.tile,
              {
                backgroundColor: selected ? palette.peach : palette.surface,
                borderColor: selected ? palette.rose : palette.border,
              },
            ]}
          >
            <BottleIllustration
              shape={packaging}
              colors={selected ? packagingTileBottles.selected : unselectedBottle}
              size="option"
            />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={fixedWidthMaxFontScale}
              style={[
                styles.label,
                language === 'bg' && styles.longLabel,
                {
                  color: selected ? palette.onAccent : palette.text,
                  fontFamily: fonts.bodySemiBold,
                },
              ]}
            >
              {messages.packagings[packaging]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  tile: {
    flex: 1,
    height: 92,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.snug,
    paddingBottom: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.option,
  },
  label: {
    fontSize: fontSizes.kicker,
  },
  // "Капкомер" fills its tile on a narrow phone, so it keeps clear of the border.
  longLabel: {
    marginHorizontal: spacing.hairline,
    textAlign: 'center',
  },
});

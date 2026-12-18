import { StyleSheet, Text, View } from 'react-native';

import { actives, type Active } from '@/features/products/constants';
import { useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, radii, spacing } from '@/theme/tokens';

type ActiveChipsProps = {
  values: Active[];
};

// Product details' Key actives, always in the form's order.
export function ActiveChips({ values }: ActiveChipsProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();

  return (
    <View style={styles.row}>
      {actives
        .filter((active) => values.includes(active))
        .map((active) => (
          <View key={active} style={[styles.chip, { backgroundColor: palette.peach }]}>
            <Text
              numberOfLines={1}
              style={[styles.label, { color: palette.onAccent, fontFamily: fonts.bodySemiBold }]}
            >
              {messages.actives[active]}
            </Text>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  chip: {
    maxWidth: '100%',
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
  },
  label: {
    fontSize: fontSizes.meta,
  },
});

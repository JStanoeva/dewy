import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';

type EmptyStateProps = {
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
};

export function EmptyState({ title, message, action }: EmptyStateProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: palette.text, fontFamily: fonts.displayItalicRegular }]}>
        {title}
      </Text>
      <Text style={[styles.message, { color: palette.textMuted, fontFamily: fonts.body }]}>
        {message}
      </Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: palette.primary, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text
            style={[
              styles.buttonLabel,
              { color: palette.onPrimary, fontFamily: fonts.bodySemiBold },
            ]}
          >
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.screen * 2,
  },
  title: {
    overflow: 'visible',
    fontSize: fontSizes.section,
    textAlign: 'center',
  },
  message: {
    fontSize: fontSizes.secondary,
    textAlign: 'center',
  },
  button: {
    height: minTouchTarget,
    justifyContent: 'center',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.xxl,
    borderRadius: radii.pill,
  },
  buttonLabel: {
    fontSize: fontSizes.secondary,
  },
});

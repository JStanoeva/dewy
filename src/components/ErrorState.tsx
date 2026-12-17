import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';

type ErrorStateProps = {
  message: string;
  onRetry: () => void;
  retrying?: boolean;
};

export function ErrorState({ message, onRetry, retrying = false }: ErrorStateProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();

  return (
    <View accessibilityRole="alert" style={styles.container}>
      <Text style={[styles.title, { color: palette.text, fontFamily: fonts.displayItalicRegular }]}>
        Something went wrong
      </Text>
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.message, { color: palette.textMuted, fontFamily: fonts.body }]}
      >
        {message}
      </Text>
      {/* Without a label, Android names the button "busy" while it retries and keeps that name after. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={retrying ? 'Trying again' : 'Try again'}
        accessibilityState={{ disabled: retrying, busy: retrying }}
        disabled={retrying}
        onPress={onRetry}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: palette.primary, opacity: retrying || pressed ? 0.7 : 1 },
        ]}
      >
        <Text
          style={[styles.buttonLabel, { color: palette.onPrimary, fontFamily: fonts.bodySemiBold }]}
        >
          {retrying ? 'Trying again…' : 'Try again'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.screen,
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

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useMessages } from '@/i18n/useMessages';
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
  const messages = useMessages();

  return (
    <View accessibilityRole="alert" style={styles.container}>
      <Text style={[styles.title, { color: palette.text, fontFamily: fonts.displayItalicRegular }]}>
        {messages.common.errorTitle}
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
        accessibilityLabel={retrying ? messages.common.tryingAgain : messages.common.tryAgain}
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
          {retrying ? `${messages.common.tryingAgain}…` : messages.common.tryAgain}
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

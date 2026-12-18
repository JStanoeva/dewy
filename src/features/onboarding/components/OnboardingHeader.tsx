import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useLanguage, useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';

// The header row sits at the artboard's y 48 and is 44 high, like the form modals' header.
const headerTop = 48;
const headerHeight = 44;
const stepCount = 3;

type OnboardingHeaderProps = {
  step: 1 | 2 | 3;
  // Step 1 has none, as the user has just signed up.
  onBack?: () => void;
  // Step 3 has none (choice 7a).
  onSkip?: () => void;
  // Skip shows a spinner while its own request runs, and Back and Skip stay inert while any request does.
  skipping?: boolean;
  disabled: boolean;
};

export function OnboardingHeader({
  step,
  onBack,
  onSkip,
  skipping = false,
  disabled,
}: OnboardingHeaderProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const { language } = useLanguage();
  const { fontScale } = useWindowDimensions();
  const steps = Array.from({ length: stepCount }, (_, index) => index + 1);

  return (
    <View style={styles.header}>
      <View style={styles.side}>
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={messages.common.back}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={onBack}
            style={({ pressed }) => [
              styles.back,
              {
                backgroundColor: palette.surface,
                boxShadow: palette.iconButtonShadow,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Svg
              width={20}
              height={20}
              viewBox="0 0 24 24"
              fill="none"
              stroke={palette.text}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Path d="M15 18l-6-6 6-6" />
            </Svg>
          </Pressable>
        ) : null}
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={messages.onboarding.progress(step, stepCount)}
        style={styles.pills}
      >
        {steps.map((number) => (
          <View
            key={number}
            style={[
              styles.pill,
              { backgroundColor: number <= step ? palette.primary : palette.track },
            ]}
          />
        ))}
      </View>
      <View style={[styles.side, styles.end]}>
        {onSkip ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={messages.onboarding.skip}
            accessibilityState={{ disabled, busy: skipping }}
            disabled={disabled}
            onPress={onSkip}
            style={({ pressed }) => [styles.skip, { opacity: pressed ? 0.6 : 1 }]}
          >
            {skipping ? (
              <ActivityIndicator color={palette.ink} />
            ) : (
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit={language === 'bg' && fontScale > 1}
                style={[styles.skipLabel, { color: palette.ink, fontFamily: fonts.bodySemiBold }]}
              >
                {messages.onboarding.skip}
              </Text>
            )}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: headerTop,
    height: headerHeight,
    paddingHorizontal: spacing.xxl,
  },
  // Both sides share what the pills leave, so a longer word for Skip can't push them off centre.
  side: {
    flex: 1,
    alignItems: 'flex-start',
  },
  end: {
    alignItems: 'flex-end',
  },
  back: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  pills: {
    flexDirection: 'row',
    gap: spacing.snug,
  },
  pill: {
    width: 40,
    height: 6,
    borderRadius: radii.pill,
  },
  skip: {
    marginLeft: spacing.sm,
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipLabel: {
    fontSize: fontSizes.secondary,
  },
});

import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';

// The header row sits at the artboard's y 48 and is 44 high, so a form under it scrolls from y 92.
const headerTop = 48;
const headerHeight = 44;
export const formHeaderBottom = headerTop + headerHeight;

type FormHeaderProps = {
  title: string;
  onClose: () => void;
  // A pushed screen passes its back label, e.g. "Back to settings", and gets Settings' back chevron instead of ×.
  backLabel?: string;
};

// The form screens' header: a round close or back button, a centred title and a spacer that balances it.
export function FormHeader({ title, onClose, backLabel }: FormHeaderProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={backLabel ?? messages.common.close}
        onPress={onClose}
        style={({ pressed }) => [
          styles.iconButton,
          {
            backgroundColor: palette.surface,
            boxShadow: palette.iconButtonShadow,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        {backLabel ? <BackIcon color={palette.text} /> : <CloseIcon color={palette.text} />}
      </Pressable>
      <Text style={[styles.title, { color: palette.text, fontFamily: fonts.bodyBold }]}>
        {title}
      </Text>
      <View style={styles.iconButton} />
    </View>
  );
}

function CloseIcon({ color }: { color: string }) {
  return (
    <Svg
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
    >
      <Path d="M6 6l12 12M18 6L6 18" />
    </Svg>
  );
}

function BackIcon({ color }: { color: string }) {
  return (
    <Svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M15 18l-6-6 6-6" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: headerTop,
    height: headerHeight,
    paddingHorizontal: spacing.xxl,
  },
  iconButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  title: {
    fontSize: fontSizes.body,
  },
});

import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';

import { useMessages } from '@/i18n/useMessages';
import { FAB_OVERHANG } from '@/navigation/DewyTabBar';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';

type UndoBarProps = {
  productName: string;
  onUndo: () => void;
};

// Floats above the tab bar while a swiped step can still come back, in the screen's opposite colour.
export function UndoBar({ productName, onUndo }: UndoBarProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const reducedMotion = useReducedMotion();

  return (
    <Animated.View
      // With animations off, the fade's only frame can come before Android has the bar, which then stays invisible.
      entering={reducedMotion ? undefined : FadeIn.duration(150)}
      exiting={FadeOut.duration(150)}
      style={[styles.bar, { backgroundColor: palette.ink }]}
    >
      <View
        accessible
        accessibilityLabel={messages.routines.productRemoved(productName)}
        style={styles.message}
      >
        <Text
          numberOfLines={1}
          style={[styles.name, { color: palette.background, fontFamily: fonts.bodySemiBold }]}
        >
          {productName}
        </Text>
        <Text style={[styles.text, { color: palette.background, fontFamily: fonts.body }]}>
          {messages.routines.removed}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={messages.routines.undoRemoving(productName)}
        onPress={onUndo}
        style={({ pressed }) => [styles.undo, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Text style={[styles.undoLabel, { color: palette.inkAccent, fontFamily: fonts.bodyBold }]}>
          {messages.routines.undo}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    // Clears the tab bar's raised add button.
    bottom: FAB_OVERHANG + spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: spacing.xl,
    paddingRight: spacing.xxs,
    borderRadius: radii.banner,
  },
  message: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  name: {
    flexShrink: 1,
    fontSize: fontSizes.secondary,
  },
  text: {
    fontSize: fontSizes.secondary,
  },
  undo: {
    minWidth: minTouchTarget,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  undoLabel: {
    fontSize: fontSizes.secondary,
  },
});

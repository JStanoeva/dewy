import { useEffect, useRef, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MarkedText } from '@/components/MarkedText';
import { useModalSettled } from '@/hooks/useModalSettled';
import { useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import type { Period } from '@/theme/period';
import { descenderRoom, fontSizes, letterSpacings, radii, spacing } from '@/theme/tokens';

type RemoveStepSheetProps = {
  productName: string;
  period: Period;
  removing: boolean;
  failed: boolean;
  onClose: () => void;
  onRemove: () => void;
};

// The Delete product confirm step; Cancel, the scrim and back stay enabled while it removes.
export function RemoveStepSheet({
  productName,
  period,
  removing,
  failed,
  onClose,
  onRemove,
}: RemoveStepSheetProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const insets = useSafeAreaInsets();
  const { settled, onRootLayout } = useModalSettled();
  const titleRef = useRef<ComponentRef<typeof Text>>(null);

  useEffect(() => {
    if (settled && titleRef.current) {
      AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
    }
  }, [settled]);

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root} onLayout={onRootLayout}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={messages.common.close}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim }]}
        />
        <View
          pointerEvents={settled ? 'auto' : 'none'}
          importantForAccessibility={settled ? 'auto' : 'no-hide-descendants'}
          style={[
            styles.sheet,
            { backgroundColor: palette.surface, paddingBottom: spacing.screen + insets.bottom },
            !settled && styles.unsettled,
          ]}
        >
          <Text
            ref={titleRef}
            accessibilityRole="header"
            style={[styles.title, { color: palette.text, fontFamily: fonts.display }]}
          >
            <MarkedText markedStyle={{ color: palette.emphasis, fontFamily: fonts.displayItalic }}>
              {messages.stepForm.removeTitle}
            </MarkedText>
          </Text>
          <Text style={[styles.message, { color: palette.textMuted, fontFamily: fonts.body }]}>
            <Text style={{ color: palette.text, fontFamily: fonts.bodyBold }}>{productName}</Text>{' '}
            {messages.stepForm.removeText[period]}
          </Text>
          {failed ? (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[styles.error, { color: palette.warning, fontFamily: fonts.bodyMedium }]}
            >
              {messages.stepForm.errors.removeFailed}
            </Text>
          ) : null}
          <View style={styles.buttons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={messages.stepForm.removeStep}
              accessibilityState={{ disabled: removing, busy: removing }}
              disabled={removing}
              onPress={onRemove}
              style={({ pressed }) => [
                styles.pillButton,
                { backgroundColor: palette.warning, opacity: pressed ? 0.9 : 1 },
              ]}
            >
              {removing ? (
                <ActivityIndicator color={palette.onPrimary} />
              ) : (
                <Text
                  style={[
                    styles.removeLabel,
                    { color: palette.onPrimary, fontFamily: fonts.bodyBold },
                  ]}
                >
                  {messages.stepForm.removeStep}
                </Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [
                styles.pillButton,
                { backgroundColor: palette.background, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text
                style={[
                  styles.cancelLabel,
                  { color: palette.text, fontFamily: fonts.bodySemiBold },
                ]}
              >
                {messages.common.cancel}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  unsettled: {
    opacity: 0,
  },
  sheet: {
    paddingTop: spacing.screen,
    paddingHorizontal: spacing.screen,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
  },
  title: {
    overflow: 'visible',
    paddingBottom: descenderRoom,
    marginBottom: -descenderRoom,
    fontSize: fontSizes.section,
    lineHeight: fontSizes.section * 1.15,
    letterSpacing: letterSpacings.title,
  },
  message: {
    marginTop: spacing.xs,
    fontSize: fontSizes.secondary,
    lineHeight: 18.9,
  },
  error: {
    marginTop: spacing.md,
    fontSize: fontSizes.meta,
  },
  buttons: {
    gap: spacing.sm,
    marginTop: spacing.xxl,
  },
  pillButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.screen,
    borderRadius: radii.pill,
  },
  removeLabel: {
    fontSize: fontSizes.body,
  },
  cancelLabel: {
    fontSize: fontSizes.body,
  },
});

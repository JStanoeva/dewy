import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { categoryDetails } from '@/features/products/constants';
import { StepCard, stepTileCenter } from '@/features/routines/components/StepCard';
import type { RoutineStep } from '@/features/routines/types';
import { formatDuration } from '@/features/routines/utils/stepOptions';
import { describeWeekdays, formatWeekdays, isDaily } from '@/features/routines/utils/weekSchedule';
import { useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, radii, spacing } from '@/theme/tokens';

type RoutineStepRowProps = {
  step: RoutineStep;
  number: number;
  // The wait line only shows between two steps, never after the last one.
  showWait: boolean;
  onPress: () => void;
  // Routines' drag handle, and the wait line's fade while the step is dragged.
  handle?: ReactNode;
  waitStyle?: AnimatedStyle<ViewStyle>;
  // Routines' swipe: the card's slide, and the Remove action it uncovers.
  swipeStyle?: AnimatedStyle<ViewStyle>;
  underCard?: ReactNode;
};

const waitLineWidth = 2;

export function RoutineStepRow({
  step,
  number,
  showWait,
  onPress,
  handle,
  waitStyle,
  swipeStyle,
  underCard,
}: RoutineStepRowProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const daily = isDaily(step.weekdays);
  const waitMinutes = showWait ? step.waitMinutes : null;
  const accessibilityLabel = [
    `Step ${number}`,
    categoryDetails[step.product.category].stepKind,
    step.product.name,
    formatDuration(step.durationSeconds),
    describeWeekdays(step.weekdays, messages),
    waitMinutes ? `then wait ${waitMinutes} min` : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Edit this step"
      onPress={onPress}
      style={({ pressed }) => [styles.container, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View>
        {underCard}
        <Animated.View style={swipeStyle}>
          <StepCard
            step={step}
            number={number}
            handle={handle}
            timeAccessory={
              <View
                style={[
                  styles.daysChip,
                  { backgroundColor: daily ? palette.chipSoft : palette.peach },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.daysLabel,
                    { color: daily ? palette.text : palette.onAccent, fontFamily: fonts.bodyBold },
                  ]}
                >
                  {formatWeekdays(step.weekdays, messages)}
                </Text>
              </View>
            }
          />
        </Animated.View>
      </View>
      {waitMinutes ? (
        <Animated.View
          style={[
            styles.wait,
            { paddingLeft: stepTileCenter(handle !== undefined) - waitLineWidth / 2 },
            waitStyle,
          ]}
        >
          <Svg width={waitLineWidth} height={22}>
            <Line
              x1={waitLineWidth / 2}
              y1={0}
              x2={waitLineWidth / 2}
              y2={22}
              stroke={palette.rose}
              strokeWidth={waitLineWidth}
              strokeDasharray="4 4"
            />
          </Svg>
          <View style={styles.waitLabel}>
            <Svg
              width={14}
              height={14}
              viewBox="0 0 24 24"
              fill="none"
              stroke={palette.textMuted}
              strokeWidth={2}
              strokeLinecap="round"
            >
              <Circle cx={12} cy={12} r={8} />
              <Path d="M12 8v4l2.5 2.5" />
            </Svg>
            <Text
              style={[
                styles.waitText,
                { color: palette.textMuted, fontFamily: fonts.bodySemiBold },
              ]}
            >
              Wait {waitMinutes} min before the next step
            </Text>
          </View>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  // At a big font a long schedule ends in "…" instead of running past the card.
  daysChip: {
    flexShrink: 1,
    paddingVertical: 5,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
  },
  daysLabel: {
    fontSize: fontSizes.kicker,
  },
  // The dashed line runs down from the middle of the tile above it.
  wait: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  waitLabel: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.snug,
  },
  waitText: {
    flexShrink: 1,
    fontSize: fontSizes.kicker,
  },
});

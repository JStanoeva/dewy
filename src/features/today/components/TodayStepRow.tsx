import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { StepCard } from '@/features/routines/components/StepCard';
import { formatDuration } from '@/features/routines/utils/stepOptions';
import { useToggleCompletion } from '@/features/today/hooks/useTodayRoutine';
import type { TodayStep } from '@/features/today/utils/buildTodayRoutine';
import { useMessages } from '@/i18n/useMessages';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { radii } from '@/theme/tokens';
import type { LocalDate } from '@/utils/localDate';

type TodayStepRowProps = {
  item: TodayStep;
  localDate: LocalDate;
  onOpenProduct: () => void;
};

export function TodayStepRow({ item, localDate, onOpenProduct }: TodayStepRowProps) {
  const { palette } = useDewyTheme();
  const messages = useMessages();
  const toggle = useToggleCompletion(item.step.id, item.step.period, item.step.productId);
  const { step, number, done } = item;
  const scale = useSharedValue(1);
  // Set by an accepted tick, so only the user's own tick pops; a flip-back, a refetch or an untick redraws at once.
  const tapped = useRef(false);
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  useEffect(() => {
    scale.set(
      done && tapped.current
        ? withSequence(withTiming(1.15, { duration: 100 }), withTiming(1, { duration: 150 }))
        : 1,
    );
    tapped.current = false;
  }, [done, scale]);

  const accessibilityLabel = [
    messages.steps.number(number),
    messages.steps.kinds[step.product.category],
    step.product.name,
    formatDuration(step.durationSeconds, messages),
  ].join(', ');

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={accessibilityLabel}
      accessibilityActions={[{ name: 'longpress', label: messages.today.openProduct }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') {
          onOpenProduct();
        }
      }}
      onPress={() => {
        if (toggle(localDate)) {
          tapped.current = true;
        }
      }}
      onLongPress={onOpenProduct}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <StepCard
        step={step}
        number={number}
        done={done}
        accessory={
          <Animated.View
            style={[
              styles.check,
              {
                borderColor: done ? palette.accentStrong : palette.uncheckedRing,
                backgroundColor: done ? palette.accentStrong : 'transparent',
              },
              checkStyle,
            ]}
          >
            {done ? (
              <Svg
                width={16}
                height={16}
                viewBox="0 0 24 24"
                fill="none"
                stroke={palette.onPrimary}
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <Path d="M5 12.5l4.5 4.5L19 7.5" />
              </Svg>
            ) : null}
          </Animated.View>
        }
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  check: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: radii.pill,
  },
});

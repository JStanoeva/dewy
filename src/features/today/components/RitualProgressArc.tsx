import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import type { TodayStep } from '@/features/today/utils/buildTodayRoutine';
import { arcPath, arcPoint } from '@/features/today/utils/progressArc';
import { useDewyTheme } from '@/theme/ThemeProvider';
import type { Period } from '@/theme/period';

// The marker's glow has a 23 radius; both Svgs put their origin BLEED in from their corner, so moving the marker by an arc point centres it there.
const BLEED = 23;
const WIDTH = 300 + BLEED * 2;
const HEIGHT = 150 + BLEED * 2;
// The artboard's inset 9px -5px shadow: the moon's disc minus a copy moved 9 right and 5 up.
const CRESCENT = 'M11.34 9.82A15 15 0 1 1 -2.34 -14.82A15 15 0 0 0 11.34 9.82Z';
const glide = { duration: 450, easing: Easing.out(Easing.cubic) };

const AnimatedPath = Animated.createAnimatedComponent(Path);

type RitualProgressArcProps = {
  period: Period;
  steps: readonly TodayStep[];
};

// Glides when the done count changes; Today keys it on the ritual, the day and the step count, so those draw it in place.
export function RitualProgressArc({ period, steps }: RitualProgressArcProps) {
  const { palette } = useDewyTheme();
  const progress = steps.filter((item) => item.done).length / steps.length;
  const shown = useSharedValue(progress);

  useEffect(() => {
    shown.set(withTiming(progress, glide));
  }, [progress, shown]);

  // Hidden at nothing done, where the round cap would still draw a dot.
  const lineProps = useAnimatedProps(() => ({
    d: arcPath(shown.get()),
    strokeOpacity: shown.get() > 0.001 ? 1 : 0,
  }));

  const markerStyle = useAnimatedStyle(() => {
    const point = arcPoint(shown.get());
    return { transform: [{ translateX: point.x }, { translateY: point.y }] };
  });

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={styles.arc}
    >
      <Svg width={WIDTH} height={HEIGHT} viewBox={`${-BLEED} ${-BLEED} ${WIDTH} ${HEIGHT}`}>
        <Path
          d={arcPath(1)}
          fill="none"
          stroke={palette.track}
          strokeWidth={12}
          strokeLinecap="round"
          strokeDasharray={period === 'evening' ? [1, 10] : undefined}
        />
        <AnimatedPath
          animatedProps={lineProps}
          fill="none"
          stroke={palette.rose}
          strokeWidth={12}
          strokeLinecap="round"
        />
        {steps.map((item, index) => {
          const dot = arcPoint((index + 0.5) / steps.length);
          return (
            <Circle
              key={item.step.id}
              cx={dot.x}
              cy={dot.y}
              r={5}
              fill={item.done ? palette.accentStrong : palette.arcDot}
              stroke={item.done ? palette.accentStrong : palette.uncheckedRing}
              strokeWidth={2}
            />
          );
        })}
      </Svg>
      <Animated.View style={[styles.marker, markerStyle]}>
        <Svg
          width={BLEED * 2}
          height={BLEED * 2}
          viewBox={`${-BLEED} ${-BLEED} ${BLEED * 2} ${BLEED * 2}`}
        >
          {period === 'morning' ? (
            <>
              <Circle r={BLEED} fill={palette.sunHalo} />
              <Circle r={13} fill={palette.salmon} stroke={palette.sunRing} strokeWidth={4} />
            </>
          ) : (
            <>
              <Circle r={BLEED} fill={palette.moonHalo} />
              <Circle r={15} fill={palette.background} />
              <Path d={CRESCENT} fill={palette.moon} />
            </>
          )}
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  arc: {
    position: 'absolute',
    top: -BLEED,
    left: -BLEED,
  },
  marker: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});

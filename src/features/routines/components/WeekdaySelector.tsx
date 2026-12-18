import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { FieldError } from '@/components/FieldError';
import { everyDay } from '@/features/routines/utils/stepOptions';
import { useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import type { Period } from '@/theme/period';
import { fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';

type WeekdaySelectorProps = {
  // ISO weekdays, Monday = 1 … Sunday = 7.
  value: readonly number[];
  onToggleDay: (day: number) => void;
  onEveryDay: () => void;
  // Ticked days take the ritual's colour, as the Routines week strip does; with both, they split corner to corner.
  tint: Period | 'both';
  error?: string;
  disabled?: boolean;
};

// Half the 6dp gap on each side keeps the tiles 44 wide on a 360dp phone without overlapping.
const tileSlop = { left: spacing.snug / 2, right: spacing.snug / 2 };
// The slop stays inside the 18 gap above and the 8 gap below, so it never takes a day tile's taps.
const everyDaySlop = { top: 18, bottom: spacing.xs, left: spacing.lg, right: spacing.lg };

export function WeekdaySelector({
  value,
  onToggleDay,
  onEveryDay,
  tint,
  error,
  disabled,
}: WeekdaySelectorProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const tickedColor = tint === 'evening' ? palette.rose : palette.peach;
  const isEveryDay = everyDay.every((day) => value.includes(day));

  return (
    <View>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: palette.text, fontFamily: fonts.bodySemiBold }]}>
          {messages.stepForm.days}
        </Text>
        {isEveryDay ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled }}
            disabled={disabled}
            hitSlop={everyDaySlop}
            onPress={onEveryDay}
            style={styles.everyDay}
          >
            <Text
              style={[styles.label, { color: palette.emphasis, fontFamily: fonts.bodySemiBold }]}
            >
              {messages.stepForm.everyDay}
            </Text>
          </Pressable>
        )}
      </View>
      <View style={styles.tiles}>
        {messages.dates.weekdayLetters.map((letter, index) => {
          const day = index + 1;
          const checked = value.includes(day);
          const split = checked && tint === 'both';
          return (
            <Pressable
              key={day}
              accessibilityRole="checkbox"
              accessibilityLabel={messages.dates.weekdays[index]}
              accessibilityState={{ checked, disabled }}
              disabled={disabled}
              hitSlop={tileSlop}
              onPress={() => onToggleDay(day)}
              style={[
                styles.tile,
                checked
                  ? { backgroundColor: tickedColor, borderColor: tickedColor }
                  : { backgroundColor: palette.surface, borderColor: palette.mauve },
                split ? styles.splitTile : null,
              ]}
            >
              {split ? (
                <Svg
                  width="100%"
                  height="100%"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  pointerEvents="none"
                  style={StyleSheet.absoluteFill}
                >
                  <Polygon points="100,0 100,100 0,100" fill={palette.rose} />
                </Svg>
              ) : null}
              <Text
                style={[
                  styles.letter,
                  { color: checked ? palette.onAccent : palette.text, fontFamily: fonts.bodyBold },
                ]}
              >
                {letter}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <FieldError style={styles.error}>{error}</FieldError> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Keeps its height when the link hides, so the tiles never jump.
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 18,
  },
  label: {
    fontSize: fontSizes.meta,
  },
  everyDay: {
    minHeight: 18,
    justifyContent: 'center',
  },
  tiles: {
    flexDirection: 'row',
    gap: spacing.snug,
    marginTop: spacing.xs,
  },
  tile: {
    flex: 1,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: radii.tile,
  },
  // No border, so the rounded clip and the rose half reach the tile's outer edge.
  splitTile: {
    borderWidth: 0,
    overflow: 'hidden',
  },
  letter: {
    fontSize: fontSizes.secondary,
  },
  error: {
    marginTop: spacing.snug,
  },
});

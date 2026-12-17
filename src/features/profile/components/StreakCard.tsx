import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { StreakHistory } from '@/features/profile/hooks/useStreakHistory';
import { calculateStreak, type StreakDay } from '@/features/profile/utils/calculateStreak';
import { useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme, useRitualPeriod } from '@/theme/ThemeProvider';
import {
  descenderRoom,
  fixedWidthMaxFontScale,
  fontSizes,
  letterSpacings,
  minTouchTarget,
  radii,
  spacing,
} from '@/theme/tokens';
import { isoWeekday } from '@/utils/localDate';

type StreakCardProps = {
  history: StreakHistory | undefined;
  // Nothing cached and the load failed; it stays true while Try again runs.
  failed: boolean;
  retrying: boolean;
  onRetry: () => void;
};

function dayWord(count: number) {
  return count === 1 ? 'day' : 'days';
}

// TalkBack's words for one day; today's unfinished rituals are "not yet", not missed.
function describeDay(day: StreakDay, isToday: boolean) {
  if (day.morningDone && day.eveningDone) {
    return 'morning and evening done';
  }
  if (day.morningDone) {
    return isToday ? 'morning done, evening not yet' : 'morning done';
  }
  if (day.eveningDone) {
    return isToday ? 'morning not yet, evening done' : 'evening done';
  }
  return isToday ? 'nothing done yet' : 'nothing done';
}

// Profile's Ritual streak: the run, the best run and the last seven ritual days ending on Today's day.
export function StreakCard({ history, failed, retrying, onRetry }: StreakCardProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const { ritualDate } = useRitualPeriod();
  const kicker = (
    <Text style={[styles.kicker, { color: palette.peach, fontFamily: fonts.bodyBold }]}>
      Ritual streak
    </Text>
  );

  if (!history) {
    return (
      <View style={[styles.card, { backgroundColor: palette.plum }]}>
        {kicker}
        {failed ? (
          <>
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.errorText, { color: palette.lilac, fontFamily: fonts.body }]}
            >
              {"Couldn't load your streak. Check your connection and try again."}
            </Text>
            {/* Without a label, Android names the button "busy" while it retries and keeps that name after. */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={retrying ? 'Trying again' : 'Try again'}
              accessibilityState={{ disabled: retrying, busy: retrying }}
              disabled={retrying}
              onPress={onRetry}
              style={({ pressed }) => [styles.retry, { opacity: retrying || pressed ? 0.6 : 1 }]}
            >
              <Text
                style={[
                  styles.retryLabel,
                  { color: palette.peach, fontFamily: fonts.bodySemiBold },
                ]}
              >
                {retrying ? 'Trying again…' : 'Try again'}
              </Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator
            accessibilityLabel="Loading"
            color={palette.onPlum}
            style={styles.spinner}
          />
        )}
      </View>
    );
  }

  const { current, best, last7 } = calculateStreak(
    history.stamps,
    ritualDate,
    history.weekdayHistory,
  );
  const week = last7
    .map((day) =>
      day.date === ritualDate
        ? `today, ${describeDay(day, true)}`
        : `${messages.dates.weekdays[isoWeekday(day.date) - 1]}, ${describeDay(day, false)}`,
    )
    .join('; ');
  const bestText = best > 0 ? ` Best: ${best} ${dayWord(best)}.` : '';
  const label = `Ritual streak: ${current} ${dayWord(current)}.${bestText} Last 7 days: ${week}.`;

  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[styles.card, { backgroundColor: palette.plum }]}
    >
      <View style={styles.top}>
        <View style={styles.count}>
          {kicker}
          <Text style={[styles.number, { color: palette.onPlum, fontFamily: fonts.display }]}>
            {`${current} `}
            <Text style={[styles.unit, { color: palette.peach, fontFamily: fonts.displayItalic }]}>
              {dayWord(current)}
            </Text>
          </Text>
        </View>
        {best > 0 ? (
          <Text style={[styles.best, { color: palette.lilac, fontFamily: fonts.body }]}>
            Best: {best} {dayWord(best)}
          </Text>
        ) : null}
      </View>

      <View style={styles.week}>
        {last7.map((day) => {
          const isToday = day.date === ritualDate;
          return (
            <View key={day.date} style={styles.day}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={fixedWidthMaxFontScale}
                style={[
                  styles.dayLabel,
                  {
                    color: isToday ? palette.onPlum : palette.lilac,
                    // The artboard's 800 isn't loaded, so today uses the heaviest loaded weight.
                    fontFamily: isToday ? fonts.bodyBold : fonts.bodySemiBold,
                  },
                ]}
              >
                {isToday ? 'Today' : messages.dates.weekdayLetters[isoWeekday(day.date) - 1]}
              </Text>
              <View
                style={[
                  styles.dot,
                  {
                    borderColor: palette.peach,
                    backgroundColor: day.morningDone ? palette.peach : 'transparent',
                  },
                ]}
              />
              <View
                style={[
                  styles.dot,
                  {
                    borderColor: palette.rose,
                    backgroundColor: day.eveningDone ? palette.rose : 'transparent',
                  },
                ]}
              />
            </View>
          );
        })}
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: palette.peach }]} />
          <Text style={[styles.legendText, { color: palette.lilac, fontFamily: fonts.body }]}>
            Morning done
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: palette.rose }]} />
          <Text style={[styles.legendText, { color: palette.lilac, fontFamily: fonts.body }]}>
            Evening done
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.xl,
    borderRadius: radii.card,
  },
  kicker: {
    fontSize: fontSizes.kicker,
    letterSpacing: letterSpacings.sectionLabel,
    textTransform: 'uppercase',
  },
  spinner: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
  errorText: {
    marginTop: spacing.snug,
    fontSize: fontSizes.meta,
  },
  // 44 high for the finger, pulled back so the card keeps its padding below the label.
  retry: {
    minHeight: minTouchTarget,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    marginBottom: -spacing.md,
  },
  retryLabel: {
    fontSize: fontSizes.secondary,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  count: {
    flex: 1,
  },
  number: {
    marginTop: spacing.xxs,
    overflow: 'visible',
    paddingBottom: descenderRoom,
    marginBottom: -descenderRoom,
    fontSize: fontSizes.streakCount,
    lineHeight: fontSizes.streakCount,
  },
  unit: {
    fontSize: fontSizes.subSection,
  },
  best: {
    fontSize: fontSizes.meta,
  },
  week: {
    flexDirection: 'row',
    gap: spacing.xxs,
    marginTop: spacing.lg,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  dayLabel: {
    fontSize: fontSizes.label,
  },
  dot: {
    width: 18,
    height: 18,
    borderWidth: 2,
    borderRadius: radii.pill,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.lg,
    rowGap: spacing.xxs,
    marginTop: spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.snug,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: radii.pill,
  },
  legendText: {
    fontSize: fontSizes.kicker,
  },
});

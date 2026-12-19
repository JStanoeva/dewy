import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { MarkedText } from '@/components/MarkedText';
import type { StreakHistory } from '@/features/profile/hooks/useStreakHistory';
import { calculateStreak, type StreakDay } from '@/features/profile/utils/calculateStreak';
import type { Messages } from '@/i18n/en';
import { useLanguage, useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme, useRitualPeriod } from '@/theme/ThemeProvider';
import {
  descenderRoom,
  fixedWidthMaxFontScale,
  fontSizes,
  letterSpacings,
  minTouchTarget,
  radii,
  smallestDesignWidth,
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

// TalkBack's words for one day.
function describeDay(day: StreakDay, isToday: boolean, messages: Messages) {
  const { spoken } = messages.streak;
  if (day.morningDone && day.eveningDone) {
    return spoken.both;
  }
  if (day.morningDone) {
    return isToday ? spoken.morningSoFar : spoken.morning;
  }
  if (day.eveningDone) {
    return isToday ? spoken.eveningSoFar : spoken.evening;
  }
  return isToday ? spoken.nothingYet : spoken.nothing;
}

// Profile's Ritual streak: the run, the best run and the last seven ritual days ending on Today's day.
export function StreakCard({ history, failed, retrying, onRetry }: StreakCardProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const { language } = useLanguage();
  const { width, fontScale } = useWindowDimensions();
  const { ritualDate } = useRitualPeriod();
  const kicker = (
    <Text style={[styles.kicker, { color: palette.peach, fontFamily: fonts.bodyBold }]}>
      {messages.streak.title}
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
              {messages.streak.loadFailed}
            </Text>
            {/* Without a label, Android names the button "busy" while it retries and keeps that name after. */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={retrying ? messages.common.tryingAgain : messages.common.tryAgain}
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
                {retrying ? `${messages.common.tryingAgain}…` : messages.common.tryAgain}
              </Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator
            accessibilityLabel={messages.common.loading}
            color={palette.onPlum}
            style={styles.spinner}
          />
        )}
      </View>
    );
  }

  // Only English's "Today" can be too wide for its day; Android can shrink a text that fits.
  const todayMayShrink = language === 'en' && (fontScale > 1 || width < smallestDesignWidth);
  const { current, best, last7 } = calculateStreak(
    history.stamps,
    ritualDate,
    history.weekdayHistory,
  );
  const week = last7
    .map((day) =>
      day.date === ritualDate
        ? messages.streak.spokenToday(describeDay(day, true, messages))
        : `${messages.dates.weekdays[isoWeekday(day.date) - 1]}, ${describeDay(day, false, messages)}`,
    )
    .join('; ');
  const bestText = messages.streak.best(messages.durations.days(best));
  const label = [
    `${messages.streak.title}: ${messages.durations.days(current)}.`,
    best > 0 ? `${bestText}.` : null,
    messages.streak.lastDays(week),
  ]
    .filter(Boolean)
    .join(' ');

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
            <MarkedText
              markedStyle={{
                ...styles.unit,
                color: palette.peach,
                fontFamily: fonts.displayItalic,
              }}
            >
              {messages.streak.days(current)}
            </MarkedText>
          </Text>
        </View>
        {best > 0 ? (
          <Text style={[styles.best, { color: palette.lilac, fontFamily: fonts.body }]}>
            {bestText}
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
                adjustsFontSizeToFit={isToday && todayMayShrink}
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
                {isToday
                  ? messages.streak.today
                  : messages.dates.weekdayLetters[isoWeekday(day.date) - 1]}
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
            {messages.streak.morningDone}
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: palette.rose }]} />
          <Text style={[styles.legendText, { color: palette.lilac, fontFamily: fonts.body }]}>
            {messages.streak.eveningDone}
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

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SkinSwatch } from '@/features/profile/components/SkinTypePicker';
import type { Profile } from '@/features/profile/types';
import { useLanguage, useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import {
  fixedWidthMaxFontScale,
  fontSizes,
  letterSpacings,
  minTouchTarget,
  radii,
  spacing,
} from '@/theme/tokens';

type SkinProfileCardProps = {
  profile: Profile;
  onOpen: () => void;
};

// Profile's Skin profile card: the saved details with Edit, or a short invitation with Add.
export function SkinProfileCard({ profile, onOpen }: SkinProfileCardProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const { skinType, concerns, skinGoals } = profile;
  const empty = skinType === null && concerns.length === 0 && skinGoals.length === 0;

  return (
    <View
      style={[styles.card, { backgroundColor: palette.surface, boxShadow: palette.cardShadow }]}
    >
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          style={[styles.heading, { color: palette.textMuted, fontFamily: fonts.bodyBold }]}
        >
          {messages.profile.skin}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={empty ? messages.profile.addSkin : messages.profile.editSkin}
          onPress={onOpen}
          style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Text
            style={[styles.linkLabel, { color: palette.emphasis, fontFamily: fonts.bodySemiBold }]}
          >
            {empty ? messages.profile.add : messages.common.edit}
          </Text>
        </Pressable>
      </View>

      {empty ? (
        <Text style={[styles.invite, { color: palette.textMuted, fontFamily: fonts.body }]}>
          {messages.profile.noSkin}
        </Text>
      ) : (
        <View style={styles.details}>
          {skinType ? (
            <View style={styles.typeLine}>
              <SkinSwatch type={skinType} />
              <Text style={[styles.typeName, { color: palette.text, fontFamily: fonts.display }]}>
                {messages.skin.types[skinType]}
              </Text>
            </View>
          ) : null}
          {concerns.length > 0 || skinGoals.length > 0 ? (
            <View style={styles.rows}>
              <PillRow
                label={messages.skin.concerns}
                items={concerns.map((concern) => messages.skin.concernLabels[concern])}
                background={palette.peach}
              />
              <PillRow
                label={messages.skin.goals}
                items={skinGoals.map((goal) => messages.skin.goalLabels[goal])}
                background={palette.lilac}
              />
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

type PillRowProps = {
  label: string;
  items: string[];
  background: string;
};

function PillRow({ label, items, background }: PillRowProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const { language } = useLanguage();
  if (items.length === 0) {
    return null;
  }
  return (
    <View style={styles.row}>
      <Text
        maxFontSizeMultiplier={fixedWidthMaxFontScale}
        style={[
          styles.rowLabel,
          language === 'bg' && styles.longRowLabel,
          { color: palette.textMuted, fontFamily: fonts.bodySemiBold },
        ]}
      >
        {label}
      </Text>
      {items.map((item) => (
        <View key={item} style={[styles.pill, { backgroundColor: background }]}>
          <Text
            style={[styles.pillLabel, { color: palette.onAccent, fontFamily: fonts.bodySemiBold }]}
          >
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heading: {
    flexShrink: 1,
    fontSize: fontSizes.kicker,
    letterSpacing: letterSpacings.sectionLabel,
    textTransform: 'uppercase',
  },
  // 44 high and wide for the finger, pulled back so the header row stays as drawn.
  link: {
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginVertical: -spacing.md,
  },
  linkLabel: {
    fontSize: fontSizes.secondary,
  },
  invite: {
    marginTop: spacing.snug,
    fontSize: fontSizes.secondary,
    lineHeight: fontSizes.secondary * 1.45,
  },
  details: {
    marginTop: spacing.snug,
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  typeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  typeName: {
    fontSize: fontSizes.subSection,
  },
  rows: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  rowLabel: {
    width: 64,
    fontSize: fontSizes.kicker,
  },
  // "Проблеми" would break in the middle of the word at a large text size.
  longRowLabel: {
    width: 68,
  },
  pill: {
    height: 28,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
  },
  pillLabel: {
    fontSize: fontSizes.kicker,
  },
});

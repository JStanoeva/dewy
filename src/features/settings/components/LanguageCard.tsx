import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { languageNames, languagePicks } from '@/i18n/language';
import { useLanguage, useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, radii, spacing } from '@/theme/tokens';

// A pick switches Dewy at once and stays on this phone, whoever is logged in.
export function LanguageCard() {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const { pick, phoneLanguage, setLanguage } = useLanguage();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={messages.settings.language}
      style={[styles.card, { backgroundColor: palette.surface, boxShadow: palette.cardShadow }]}
    >
      {languagePicks.map((option, index) => {
        const selected = option === pick;
        const isSystem = option === 'system';
        const label = isSystem ? messages.settings.phoneLanguage : languageNames[option];
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityLabel={isSystem ? `${label}, ${languageNames[phoneLanguage]}` : label}
            accessibilityState={{ checked: selected }}
            onPress={() => setLanguage(option)}
            style={({ pressed }) => [
              styles.row,
              index > 0 && [styles.divider, { borderTopColor: palette.divider }],
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.texts}>
              <Text style={[styles.label, { color: palette.text, fontFamily: fonts.bodySemiBold }]}>
                {label}
              </Text>
              {isSystem ? (
                <Text style={[styles.value, { color: palette.textMuted, fontFamily: fonts.body }]}>
                  {languageNames[phoneLanguage]}
                </Text>
              ) : null}
            </View>
            <View style={styles.check}>
              {selected ? (
                <Svg
                  width={20}
                  height={20}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={palette.text}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <Path d="M5 12.5l4.5 4.5L19 7.5" />
                </Svg>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: spacing.xl,
    borderRadius: radii.card,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  divider: {
    borderTopWidth: 1,
  },
  // The phone's language moves under its label when large text leaves no room beside it.
  texts: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.md,
  },
  label: {
    fontSize: fontSizes.body,
  },
  value: {
    fontSize: fontSizes.secondary,
  },
  check: {
    width: 20,
    height: 20,
  },
});

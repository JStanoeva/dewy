import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { Screen } from '@/components/Screen';
import { fontSets } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, letterSpacings, spacing } from '@/theme/tokens';

// A setup message for whoever builds Dewy, so it stays in English's fonts.
const fonts = fontSets.en;

export function ConfigErrorScreen({ problems }: { problems: string[] }) {
  const { palette } = useDewyTheme();

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.kicker, { color: palette.textMuted, fontFamily: fonts.bodyBold }]}>
          Setup needed
        </Text>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.text, fontFamily: fonts.display }]}
        >
          {"Dewy isn't "}
          <Text style={{ color: palette.emphasis, fontFamily: fonts.displayItalic }}>
            connected
          </Text>{' '}
          yet
        </Text>
        <Text style={[styles.body, { color: palette.textSoft, fontFamily: fonts.body }]}>
          Copy .env.example to .env, add your Supabase project URL and publishable key, then restart
          Expo. For an APK build, set the same variables in the EAS environment.
        </Text>
        {problems.map((problem) => (
          <Text
            key={problem}
            style={[styles.problem, { color: palette.warning, fontFamily: fonts.bodyMedium }]}
          >
            • {problem}
          </Text>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.screen,
    gap: spacing.md,
  },
  kicker: {
    fontSize: fontSizes.kicker,
    letterSpacing: letterSpacings.kicker,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: fontSizes.formTitle,
  },
  body: {
    fontSize: fontSizes.body,
    lineHeight: 21,
  },
  problem: {
    fontSize: fontSizes.secondary,
  },
});

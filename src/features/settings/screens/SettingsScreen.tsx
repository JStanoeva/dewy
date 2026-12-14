import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Screen } from '@/components/Screen';
import { useAuth } from '@/features/auth/providers/AuthProvider';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { AppearanceCard } from '@/features/settings/components/AppearanceCard';
import { NotificationSettings } from '@/features/settings/components/NotificationSettings';
import type { RootStackParamList } from '@/navigation/types';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { descenderRoom, fonts, fontSizes, letterSpacings, minTouchTarget, radii, spacing } from '@/theme/tokens';

type SettingsScreenProps = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export function SettingsScreen({ navigation }: SettingsScreenProps) {
  const { palette, paletteName } = useDewyTheme();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  // The root navigator only shows the tabs once the profile has loaded, so it is cached here.
  const profile = useProfile();
  const version = Constants.expoConfig?.version;
  // The corner circle runs up under the status bar, so its backdrop waits until the page scrolls.
  const [scrolled, setScrolled] = useState(false);

  return (
    <Screen edges={['left', 'right']} statusBarBackdrop={scrolled}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > 0)}
        scrollEventThrottle={16}
      >
        <View
          style={[
            styles.circle,
            { backgroundColor: paletteName === 'morning' ? palette.peach : palette.surfaceAlt },
          ]}
        />

        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to profile"
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [
              styles.back,
              {
                backgroundColor: palette.surface,
                boxShadow: palette.iconButtonShadow,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Svg
              width={20}
              height={20}
              viewBox="0 0 24 24"
              fill="none"
              stroke={palette.text}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Path d="M15 18l-6-6 6-6" />
            </Svg>
          </Pressable>
          {/* Keyed so a recolour redraws it in full; a recoloured title can lose its descenders. */}
          <Text
            key={paletteName}
            accessibilityRole="header"
            style={[styles.title, { color: palette.emphasis }]}
          >
            Settings
          </Text>
        </View>

        <View>
          <Text
            accessibilityRole="header"
            style={[styles.sectionLabel, { color: palette.textMuted }]}
          >
            Account
          </Text>
          <View
            style={[
              styles.card,
              { backgroundColor: palette.surface, boxShadow: palette.cardShadow },
            ]}
          >
            <SettingsRow
              label="Name"
              value={profile.data?.displayName ?? ''}
              divider
              onPress={() => navigation.navigate('EditName')}
            />
            <SettingsRow label="Email" value={session?.user.email ?? ''} divider />
            <SettingsRow
              label="Password"
              value="Change"
              accessibilityLabel="Change password"
              onPress={() => navigation.navigate('ChangePassword')}
            />
          </View>
        </View>

        <View>
          <Text
            accessibilityRole="header"
            style={[styles.sectionLabel, { color: palette.textMuted }]}
          >
            Appearance
          </Text>
          <AppearanceCard />
        </View>

        {profile.data ? (
          <View>
            <Text
              accessibilityRole="header"
              style={[styles.sectionLabel, { color: palette.textMuted }]}
            >
              Notifications
            </Text>
            <NotificationSettings profile={profile.data} />
          </View>
        ) : null}

        {version ? (
          <Text style={[styles.version, { color: palette.textMuted }]}>Dewy {version}</Text>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

type SettingsRowProps = {
  label: string;
  value: string;
  divider?: boolean;
  accessibilityLabel?: string;
  // A row that opens a screen is a button with a chevron; without it the row is read-only.
  onPress?: () => void;
};

function SettingsRow({
  label,
  value,
  divider = false,
  accessibilityLabel = `${label}, ${value}`,
  onPress,
}: SettingsRowProps) {
  const { palette } = useDewyTheme();
  const rowStyle = [
    styles.row,
    divider && [styles.divider, { borderBottomColor: palette.divider }],
  ];
  const content = (
    <>
      <Text style={[styles.rowLabel, { color: palette.text }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: palette.textMuted }]}>{value}</Text>
      {onPress ? (
        <Svg
          width={16}
          height={16}
          viewBox="0 0 24 24"
          fill="none"
          stroke={palette.textMuted}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path d="M9 6l6 6-6 6" />
        </Svg>
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={accessibilityLabel} style={rowStyle}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [rowStyle, { opacity: pressed ? 0.7 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: spacing.xxl,
    paddingTop: 48,
    paddingHorizontal: spacing.screen,
  },
  circle: {
    position: 'absolute',
    top: -170,
    right: -130,
    width: 300,
    height: 300,
    borderRadius: radii.pill,
  },
  header: {
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  back: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  title: {
    overflow: 'visible',
    paddingBottom: descenderRoom,
    marginBottom: -descenderRoom,
    fontFamily: fonts.displayItalic,
    fontSize: fontSizes.titleLarge,
    lineHeight: fontSizes.titleLarge * 1.1,
    letterSpacing: letterSpacings.title,
  },
  sectionLabel: {
    marginBottom: spacing.xs,
    marginLeft: spacing.xxs,
    fontFamily: fonts.bodyBold,
    fontSize: fontSizes.kicker,
    letterSpacing: letterSpacings.sectionLabel,
    textTransform: 'uppercase',
  },
  card: {
    paddingHorizontal: spacing.xl,
    borderRadius: radii.card,
  },
  divider: {
    borderBottomWidth: 1,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  rowLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: fontSizes.body,
  },
  rowValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: fonts.body,
    fontSize: fontSizes.secondary,
  },
  version: {
    textAlign: 'center',
    fontFamily: fonts.body,
    fontSize: fontSizes.kicker,
  },
});

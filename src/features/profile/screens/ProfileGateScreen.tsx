import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { Screen } from '@/components/Screen';
import { signOut } from '@/features/auth/services/authService';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';

// Shown while a signed-in account's profile loads; the root swaps it for onboarding or the tabs.
export function ProfileGateScreen() {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const profile = useProfile();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const signingOut = useRef(false);

  async function handleLogOut() {
    if (signingOut.current) {
      return;
    }
    signingOut.current = true;
    setIsSigningOut(true);
    try {
      await signOut();
    } catch {
      Alert.alert(messages.profile.logOutFailed, messages.profile.logOutFailedText, [
        { text: messages.common.ok },
      ]);
    } finally {
      // A logout that worked swaps this screen for Auth, so resetting here only matters after a failure.
      signingOut.current = false;
      setIsSigningOut(false);
    }
  }

  return (
    <Screen>
      <View style={styles.container}>
        {profile.isError ? (
          <>
            <ErrorState
              message={messages.profile.loadFailed}
              onRetry={() => profile.refetch()}
              retrying={profile.isFetching}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={messages.profile.logOut}
              accessibilityState={{ disabled: isSigningOut, busy: isSigningOut }}
              disabled={isSigningOut}
              onPress={handleLogOut}
              style={({ pressed }) => [styles.logOut, { opacity: pressed ? 0.6 : 1 }]}
            >
              {isSigningOut ? (
                <ActivityIndicator color={palette.textMuted} />
              ) : (
                <Text
                  style={[
                    styles.logOutLabel,
                    { color: palette.textMuted, fontFamily: fonts.bodySemiBold },
                  ]}
                >
                  {messages.profile.logOut}
                </Text>
              )}
            </Pressable>
          </>
        ) : (
          <LoadingState />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.screen,
  },
  logOut: {
    minWidth: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    borderRadius: radii.pill,
  },
  logOutLabel: {
    fontSize: fontSizes.secondary,
  },
});

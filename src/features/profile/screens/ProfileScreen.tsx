import Feather from '@expo/vector-icons/Feather';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { Screen } from '@/components/Screen';
import { signOut } from '@/features/auth/services/authService';
import { useProducts, useProductUses } from '@/features/products/hooks/useProducts';
import type { ProductStatus } from '@/features/products/types';
import { needsAttention } from '@/features/products/utils/needsAttention';
import { defaultLowUsesThreshold } from '@/features/products/utils/usesLeft';
import { FavouritesSection } from '@/features/profile/components/FavouritesSection';
import { SkinProfileCard } from '@/features/profile/components/SkinProfileCard';
import { StatTiles } from '@/features/profile/components/StatTiles';
import { StreakCard } from '@/features/profile/components/StreakCard';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { useStreakHistory } from '@/features/profile/hooks/useStreakHistory';
import type { Profile } from '@/features/profile/types';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useMessages } from '@/i18n/useMessages';
import type { MainTabParamList, MeStackParamList, RootStackParamList } from '@/navigation/types';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { descenderRoom, fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';
import { formatMonthYear, toLocalDate } from '@/utils/localDate';

type ProfileScreenProps = CompositeScreenProps<
  NativeStackScreenProps<MeStackParamList, 'Profile'>,
  CompositeScreenProps<
    BottomTabScreenProps<MainTabParamList, 'MeTab'>,
    NativeStackScreenProps<RootStackParamList>
  >
>;

export function ProfileScreen({ navigation }: ProfileScreenProps) {
  const { palette, paletteName } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const products = useProducts();
  // Only feeds Need attention's running low, so a failed count never blocks the screen.
  const productUses = useProductUses();
  // The streak card has its own loading and error states, so it never blocks the screen.
  const streakHistory = useStreakHistory();
  const today = useLocalToday();
  const [isSigningOut, setIsSigningOut] = useState(false);
  // isSigningOut only changes on the next render, so two taps in one frame would both sign out.
  const signingOut = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  // The header circle runs up under the status bar, so its backdrop waits until the page scrolls.
  const [scrolled, setScrolled] = useState(false);

  const allProducts = products.data ?? [];
  const ownedCount = allProducts.filter((product) => product.status === 'owned').length;
  const lowThreshold = profile.data?.lowUsesThreshold ?? defaultLowUsesThreshold;
  const attentionCount = allProducts.filter((product) =>
    needsAttention(product, productUses.data, lowThreshold, today),
  ).length;
  const favourites = allProducts.filter((product) => product.isFavorite);
  const loadFailed = (!profile.data && profile.isError) || (!products.data && products.isError);
  // A refetch after a failure clears isError, so the streak's error card stays while it tries again.
  const streakFailed =
    streakHistory.isError || (streakHistory.isFetching && streakHistory.errorUpdatedAt > 0);

  function retry() {
    if (profile.isError) {
      profile.refetch();
    }
    if (products.isError) {
      products.refetch();
    }
    if (streakHistory.isError) {
      streakHistory.refetch();
    }
  }

  // Local state, so the spinner only shows for a pull and not for background refetches.
  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([
      profile.refetch(),
      products.refetch(),
      productUses.refetch(),
      streakHistory.refetch(),
    ]);
    setRefreshing(false);
  }

  function openShelf(initialTab: ProductStatus, initialFilter?: 'attention') {
    navigation.navigate('ShelfTab', { screen: 'Shelf', params: { initialTab, initialFilter } });
  }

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
    <Screen edges={['left', 'right']} statusBarBackdrop={scrolled}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > 0)}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing && profile.data !== undefined && products.data !== undefined}
            onRefresh={handleRefresh}
            colors={[palette.primary]}
            progressBackgroundColor={palette.surface}
            progressViewOffset={insets.top}
            tintColor={palette.primary}
          />
        }
      >
        <View
          style={[
            styles.circle,
            { backgroundColor: paletteName === 'morning' ? palette.peach : palette.surfaceAlt },
          ]}
        />

        {profile.data ? (
          <>
            <ProfileHeader
              profile={profile.data}
              onOpenSettings={() => navigation.navigate('Settings')}
            />
            <StreakCard
              history={streakHistory.data}
              failed={streakFailed}
              retrying={streakHistory.isFetching}
              onRetry={() => streakHistory.refetch()}
            />
          </>
        ) : null}
        {profile.data && products.data ? (
          <>
            <StatTiles
              ownedCount={ownedCount}
              attentionCount={attentionCount}
              wishlistCount={allProducts.length - ownedCount}
              onOpenShelf={openShelf}
            />
            {favourites.length > 0 ? (
              <FavouritesSection
                products={favourites}
                onOpen={(productId) => navigation.navigate('ProductDetails', { productId })}
              />
            ) : null}
            <SkinProfileCard
              profile={profile.data}
              onOpen={() => navigation.navigate('SkinDetails')}
            />
          </>
        ) : loadFailed ? (
          <ErrorState
            message={messages.profile.loadFailed}
            onRetry={retry}
            retrying={profile.isFetching || products.isFetching}
          />
        ) : (
          <LoadingState />
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={messages.profile.logOut}
          accessibilityState={{ disabled: isSigningOut, busy: isSigningOut }}
          disabled={isSigningOut}
          onPress={handleLogOut}
          style={({ pressed }) => [styles.logOut, { opacity: isSigningOut || pressed ? 0.6 : 1 }]}
        >
          <Feather name="log-out" size={18} color={palette.warning} style={styles.logOutIcon} />
          <Text
            style={[styles.logOutLabel, { color: palette.warning, fontFamily: fonts.bodySemiBold }]}
          >
            {messages.profile.logOut}
          </Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

type ProfileHeaderProps = {
  profile: Profile;
  onOpenSettings: () => void;
};

function ProfileHeader({ profile, onOpenSettings }: ProfileHeaderProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const initial = Array.from(profile.displayName.trim())[0]?.toUpperCase() ?? '';
  const messages = useMessages();
  const since = formatMonthYear(toLocalDate(new Date(profile.createdAt)), messages);

  return (
    <View style={styles.header}>
      <View
        aria-hidden
        style={[
          styles.avatar,
          {
            backgroundColor: palette.salmon,
            borderColor: palette.surface,
            boxShadow: palette.avatarShadow,
          },
        ]}
      >
        <Text
          style={[
            styles.avatarInitial,
            { color: palette.onAccent, fontFamily: fonts.displayItalic },
          ]}
        >
          {initial}
        </Text>
      </View>
      <View style={styles.headerText}>
        <Text
          accessibilityRole="header"
          style={[styles.name, { color: palette.text, fontFamily: fonts.display }]}
        >
          {profile.displayName}
        </Text>
        <Text style={[styles.since, { color: palette.textMuted, fontFamily: fonts.body }]}>
          {messages.profile.since(since)}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={messages.settings.title}
        onPress={onOpenSettings}
        style={({ pressed }) => [
          styles.settings,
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
          strokeWidth={1.8}
          strokeLinecap="round"
        >
          <Path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
          <Circle cx={16} cy={7} r={2} />
          <Circle cx={10} cy={17} r={2} />
        </Svg>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: spacing.lg,
    paddingTop: 56,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.screen,
  },
  circle: {
    position: 'absolute',
    top: -170,
    left: -90,
    width: 300,
    height: 300,
    borderRadius: radii.pill,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  avatar: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderRadius: radii.pill,
  },
  avatarInitial: {
    overflow: 'visible',
    fontSize: fontSizes.avatarInitial,
  },
  headerText: {
    flex: 1,
    gap: spacing.hairline,
  },
  name: {
    overflow: 'visible',
    paddingBottom: descenderRoom,
    marginBottom: -descenderRoom,
    fontSize: fontSizes.profileName,
    lineHeight: fontSizes.profileName * 1.1,
  },
  since: {
    fontSize: fontSizes.meta,
  },
  settings: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  logOut: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  logOutIcon: {
    transform: [{ scaleX: -1 }],
  },
  logOutLabel: {
    fontSize: fontSizes.secondary,
  },
});

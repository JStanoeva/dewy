import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { MarkedText } from '@/components/MarkedText';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/features/auth/providers/AuthProvider';
import { OnboardingHeader } from '@/features/onboarding/components/OnboardingHeader';
import { OnboardingProductRow } from '@/features/onboarding/components/OnboardingProductRow';
import { RitualSummaryCard } from '@/features/onboarding/components/RitualSummaryCard';
import { RitualToggle } from '@/features/onboarding/components/RitualToggle';
import { useOnboardingDraft } from '@/features/onboarding/providers/OnboardingDraftProvider';
import {
  firstRitualSteps,
  onboardingProducts,
  sortForRituals,
  splitRituals,
} from '@/features/onboarding/utils/firstRituals';
import { categoryDetails } from '@/features/products/constants';
import { useProducts } from '@/features/products/hooks/useProducts';
import { useCompleteOnboarding } from '@/features/profile/hooks/useCompleteOnboarding';
import { useMessages } from '@/i18n/useMessages';
import type { RootStackParamList } from '@/navigation/types';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { descenderRoom, fontSizes, letterSpacings, radii, spacing } from '@/theme/tokens';

type RitualsStepScreenProps = NativeStackScreenProps<RootStackParamList, 'RitualsStep'>;

const MIN_BOTTOM_SPACE = 28;

export function RitualsStepScreen({ navigation }: RitualsStepScreenProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const { onboarding } = useMessages();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const products = useProducts();
  const { placementFor, toggle } = useOnboardingDraft();
  const completeOnboarding = useCompleteOnboarding();
  const [skipping, setSkipping] = useState(false);
  const finishing = useRef(false);

  const rows = sortForRituals(onboardingProducts(products.data ?? [])).map((product) => ({
    product,
    placement: placementFor(product),
  }));
  const rituals = splitRituals(rows);

  // Skip finishes with no ritual steps and every nudge off; Continue saves nothing yet.
  async function skip() {
    if (finishing.current || !session) {
      return;
    }
    finishing.current = true;
    setSkipping(true);
    try {
      await completeOnboarding.mutateAsync(session.user.id);
    } catch {
      setSkipping(false);
    } finally {
      finishing.current = false;
    }
  }

  return (
    <Screen edges={['left', 'right']}>
      <View
        pointerEvents="none"
        style={[styles.circle, { backgroundColor: palette.onboardingRitualsCircle }]}
      />
      <OnboardingHeader
        step={2}
        onBack={() => navigation.goBack()}
        onSkip={skip}
        skipping={skipping}
        disabled={skipping}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.kicker, { color: palette.textMuted, fontFamily: fonts.bodyBold }]}>
          {onboarding.rituals.kicker}
        </Text>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.text, fontFamily: fonts.display }]}
        >
          <MarkedText markedStyle={{ color: palette.emphasis, fontFamily: fonts.displayItalic }}>
            {onboarding.rituals.title}
          </MarkedText>
        </Text>
        <Text style={[styles.subline, { color: palette.textMuted, fontFamily: fonts.body }]}>
          {onboarding.rituals.subline}
        </Text>

        {products.data ? (
          <>
            <View accessibilityLabel={onboarding.rituals.products} style={styles.list}>
              {rows.map(({ product, placement }) => {
                const shelfOnly = !placement.am && !placement.pm;
                const meta = shelfOnly
                  ? onboarding.rituals.shelfOnly
                  : [categoryDetails[product.category].label, product.brand]
                      .filter(Boolean)
                      .join(' · ');
                return (
                  <OnboardingProductRow
                    key={product.id}
                    product={product}
                    meta={meta}
                    italicMeta={shelfOnly}
                    accessory={
                      <View style={styles.toggles}>
                        <RitualToggle
                          period="morning"
                          productName={product.name}
                          on={placement.am}
                          disabled={skipping}
                          onToggle={() => toggle(product, 'morning')}
                        />
                        <RitualToggle
                          period="evening"
                          productName={product.name}
                          on={placement.pm}
                          disabled={skipping}
                          onToggle={() => toggle(product, 'evening')}
                        />
                      </View>
                    }
                  />
                );
              })}
            </View>
            <RitualSummaryCard rituals={rituals} />
          </>
        ) : products.isPending ? (
          <LoadingState />
        ) : (
          <ErrorState
            message={onboarding.loadFailed}
            onRetry={() => products.refetch()}
            retrying={products.isFetching}
          />
        )}
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom + spacing.xs, MIN_BOTTOM_SPACE) },
        ]}
      >
        {completeOnboarding.isError && !skipping ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[styles.error, { color: palette.warning, fontFamily: fonts.bodyMedium }]}
          >
            {onboarding.skipFailed}
          </Text>
        ) : null}
        <AppButton
          pinned
          arrow
          title={onboarding.continue}
          disabled={skipping || !products.data}
          onPress={() => navigation.navigate('NudgesStep', { steps: firstRitualSteps(rituals) })}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  circle: {
    position: 'absolute',
    top: -150,
    right: -120,
    width: 280,
    height: 280,
    borderRadius: radii.pill,
  },
  content: {
    paddingTop: spacing.screen,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.screen,
  },
  kicker: {
    fontSize: fontSizes.kicker,
    letterSpacing: letterSpacings.kicker,
    textTransform: 'uppercase',
  },
  title: {
    marginTop: spacing.xs,
    overflow: 'visible',
    paddingBottom: descenderRoom,
    marginBottom: -descenderRoom,
    fontSize: fontSizes.formTitle,
    lineHeight: fontSizes.formTitle * 1.12,
    letterSpacing: letterSpacings.title,
  },
  subline: {
    marginTop: spacing.xs,
    fontSize: fontSizes.secondary,
    lineHeight: fontSizes.secondary * 1.45,
  },
  list: {
    marginTop: 18,
    gap: spacing.xs,
  },
  toggles: {
    flexDirection: 'row',
    gap: spacing.snug,
    marginRight: spacing.sm,
  },
  footer: {
    gap: spacing.xs,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.screen,
  },
  error: {
    fontSize: fontSizes.meta,
  },
});

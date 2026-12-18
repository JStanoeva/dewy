import { useNavigation } from '@react-navigation/native';
import { useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
} from 'react-native';

import { FieldError } from '@/components/FieldError';
import { FullnessTiles } from '@/features/products/components/FullnessTiles';
import { ShelfLifeBar } from '@/features/products/components/ShelfLifeCard';
import type { Fullness } from '@/features/products/constants';
import { useAdjustAmount } from '@/features/products/hooks/useProductMutations';
import { useProductUses } from '@/features/products/hooks/useProducts';
import type { Product } from '@/features/products/types';
import {
  amountFooter,
  defaultLowUsesThreshold,
  getAmountProgress,
  getUsesLeft,
  isRunningLow,
} from '@/features/products/utils/usesLeft';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { useLanguage, useMessages } from '@/i18n/useMessages';
import { getRitualDate } from '@/theme/period';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, letterSpacings, spacing } from '@/theme/tokens';

type AmountLeftProps = {
  product: Product;
  // The product's steps' days added up; 0 in no ritual.
  perWeek: number;
  // Hidden while the product is being deleted.
  canAdjust: boolean;
};

const linkSlop = { top: 13, bottom: 13, left: spacing.xs, right: spacing.xs };

// The Shelf life card's lower half: uses left, the bar, and "Feels off? Adjust".
export function AmountLeft({ product, perWeek, canAdjust }: AmountLeftProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  // As in the Shelf life card's header.
  const isBulgarian = useLanguage().language === 'bg';
  const navigation = useNavigation();
  const productUses = useProductUses();
  const lowThreshold = useProfile().data?.lowUsesThreshold ?? defaultLowUsesThreshold;
  const adjust = useAdjustAmount();
  const [adjusting, setAdjusting] = useState(false);
  const linkRef = useRef<ViewInstance>(null);
  // A second tap in the same frame still sees isPending as false, so the ref blocks it.
  const saving = useRef(false);

  // A refetch after a failure clears isError, so the failure row stays while it tries again.
  const failed = productUses.isError || (productUses.isFetching && productUses.errorUpdatedAt > 0);
  if (product.sizeMl === null || (!productUses.data && !failed)) {
    return null;
  }

  const divider = <View style={[styles.divider, { backgroundColor: palette.divider }]} />;

  if (!productUses.data) {
    return (
      <>
        {divider}
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: palette.textMuted, fontFamily: fonts.body }]}>
            {messages.amount.countFailed}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: productUses.isFetching }}
            disabled={productUses.isFetching}
            hitSlop={linkSlop}
            onPress={() => productUses.refetch()}
            style={({ pressed }) => [styles.link, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[styles.linkText, { color: palette.text, fontFamily: fonts.bodyBold }]}>
              {messages.common.tryAgain}
            </Text>
          </Pressable>
        </View>
      </>
    );
  }

  const usesLeft = getUsesLeft(product, productUses.data[product.id] ?? 0);
  if (usesLeft === null) {
    return null;
  }
  const uses = messages.amount.uses(usesLeft);
  const footer = amountFooter(product.sizeMl, usesLeft, perWeek, messages);

  function openOrCancel() {
    if (!adjusting && !adjust.isPending) {
      adjust.reset();
    }
    setAdjusting(!adjusting);
  }

  function pick(fullness: Fullness) {
    if (saving.current) {
      return;
    }
    saving.current = true;
    adjust
      .mutateAsync(
        { id: product.id, startFraction: fullness, trackedFrom: getRitualDate() },
        {
          onSuccess: () => {
            setAdjusting(false);
            if (linkRef.current) {
              AccessibilityInfo.sendAccessibilityEvent(linkRef.current, 'focus');
            }
          },
          onSettled: () => {
            saving.current = false;
          },
        },
      )
      .catch(() => {
        // The callbacks above stop once Details closes; the promise does not, so a user who left still hears of it.
        if (!navigation.isFocused()) {
          Alert.alert(messages.amount.adjustFailed(product.name), messages.common.checkConnection, [
            { text: messages.common.ok },
          ]);
        }
      });
  }

  return (
    <>
      {divider}
      <View
        accessible
        accessibilityLabel={messages.amount.spoken(uses, footer.replace(' · ', ', '))}
        style={styles.details}
      >
        <View style={[styles.header, { flexWrap: isBulgarian ? 'wrap' : 'nowrap' }]}>
          <Text style={[styles.label, { color: palette.textMuted, fontFamily: fonts.bodyBold }]}>
            {messages.amount.title}
          </Text>
          <Text
            style={[
              styles.value,
              {
                color: isRunningLow(usesLeft, lowThreshold) ? palette.warning : palette.text,
                fontFamily: fonts.display,
                textAlign: isBulgarian ? 'left' : 'right',
              },
            ]}
          >
            ≈ {uses}
          </Text>
        </View>
        <ShelfLifeBar
          progress={getAmountProgress(product.sizeMl, product.category, usesLeft)}
          highlight
          height={8}
        />
      </View>
      <View style={styles.footer}>
        <Text
          importantForAccessibility="no"
          accessibilityElementsHidden
          textBreakStrategy="balanced"
          style={[styles.footerText, { color: palette.textMuted, fontFamily: fonts.body }]}
        >
          {footer}
        </Text>
        {canAdjust ? (
          <Pressable
            ref={linkRef}
            accessibilityRole="button"
            accessibilityState={{ expanded: adjusting }}
            hitSlop={linkSlop}
            onPress={openOrCancel}
            style={({ pressed }) => [styles.link, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[styles.linkText, { color: palette.text, fontFamily: fonts.bodyBold }]}>
              {adjusting ? messages.common.cancel : messages.amount.adjust}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {adjusting && canAdjust ? (
        <View style={styles.adjust}>
          <Text
            style={[styles.adjustLabel, { color: palette.text, fontFamily: fonts.bodySemiBold }]}
          >
            {messages.amount.howFullNow}
          </Text>
          <FullnessTiles
            value={null}
            onChange={pick}
            unselectedColor={palette.background}
            disabled={adjust.isPending}
          />
          {adjust.isError ? <FieldError>{messages.amount.saveFailed}</FieldError> : null}
          <Text style={[styles.caption, { color: palette.textMuted, fontFamily: fonts.body }]}>
            {messages.amount.restarts}
          </Text>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  divider: {
    height: 1,
    marginVertical: spacing.xxs,
  },
  details: {
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: spacing.md,
  },
  label: {
    fontSize: fontSizes.meta,
    letterSpacing: letterSpacings.section,
    textTransform: 'uppercase',
  },
  value: {
    flexShrink: 1,
    fontSize: fontSizes.subSection,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  footerText: {
    flex: 1,
    fontSize: fontSizes.kicker,
  },
  // 18 tall plus the slop makes a 44 target.
  link: {
    flexShrink: 0,
    minHeight: 18,
    justifyContent: 'center',
  },
  linkText: {
    fontSize: fontSizes.meta,
    lineHeight: 18,
    textDecorationLine: 'underline',
  },
  adjust: {
    gap: spacing.snug,
  },
  adjustLabel: {
    fontSize: fontSizes.meta,
  },
  caption: {
    fontSize: fontSizes.kicker,
  },
});

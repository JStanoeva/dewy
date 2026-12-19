import Feather from '@expo/vector-icons/Feather';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';

import { BottleIllustration } from '@/components/BottleIllustration';
import { ProductPhoto } from '@/features/products/components/ProductPhoto';
import { ShelfLifeBar } from '@/features/products/components/ShelfLifeCard';
import type { Product } from '@/features/products/types';
import { nameHyphenation } from '@/features/products/utils/productLabels';
import { getShelfLife, savedLabel, shelfLifeLabel } from '@/features/products/utils/shelfLife';
import { getAmountProgress, isRunningLow } from '@/features/products/utils/usesLeft';
import { routinesOf } from '@/features/routines/utils/routineMembership';
import { useMessages } from '@/i18n/useMessages';
import { MoonIcon, SunIcon } from '@/navigation/TabIcons';
import { bottleColorsFor } from '@/theme/bottleColors';
import type { Period } from '@/theme/period';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, radii, spacing } from '@/theme/tokens';
import type { LocalDate } from '@/utils/localDate';

type ProductCardProps = {
  product: Product;
  routinePeriods: readonly Period[];
  // Null without a size, on the wishlist, or while the use counts aren't loaded.
  usesLeft: number | null;
  // The account's Running low number.
  lowThreshold: number;
  width: number;
  today: LocalDate;
  onPress: () => void;
};

export function ProductCard({
  product,
  routinePeriods,
  usesLeft,
  lowThreshold,
  width,
  today,
  onPress,
}: ProductCardProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const colors = bottleColorsFor(product.id);
  const isWish = product.status === 'wishlist';
  const shelfLife = isWish ? null : getShelfLife(product.openedOn, product.paoMonths, today);
  const isExpired = shelfLife !== null && shelfLife.daysLeft < 0;
  // Expired outranks running low, which outranks the other shelf-life statuses.
  const lowUsesLeft =
    !isExpired && usesLeft !== null && isRunningLow(usesLeft, lowThreshold) ? usesLeft : null;
  let status = messages.shelfLife.unopened;
  if (isWish) {
    status = savedLabel(product.createdAt, today, messages);
  } else if (lowUsesLeft !== null) {
    status = messages.amount.usesLeft(lowUsesLeft);
  } else if (shelfLife) {
    status = shelfLifeLabel(shelfLife.daysLeft, messages);
  }
  const bar =
    lowUsesLeft !== null && product.sizeMl !== null
      ? {
          progress: getAmountProgress(product.sizeMl, product.category, lowUsesLeft),
          highlight: true,
        }
      : shelfLife
        ? { progress: shelfLife.progress, highlight: shelfLife.isExpiringSoon }
        : null;
  const routines = isWish ? null : routinesOf(routinePeriods);
  const bottle = (
    <>
      <BottleIllustration shape={product.packaging} colors={colors} size="card" />
      <Svg width={60} height={6} style={styles.ground}>
        <Ellipse cx={30} cy={3} rx={30} ry={3} fill={palette.tileGroundShadow} />
      </Svg>
    </>
  );
  const accessibilityLabel = [
    product.name,
    product.brand,
    isWish ? messages.productCard.onWishlist : routines && messages.productCard.inRoutine[routines],
    lowUsesLeft === null ? status : messages.amount.aboutUsesLeft(lowUsesLeft),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          width,
          backgroundColor: palette.surface,
          boxShadow: palette.productCardShadow,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={[styles.tile, { backgroundColor: colors.tile }]}>
        {product.photoPath ? (
          <ProductPhoto
            path={product.photoPath}
            style={StyleSheet.absoluteFill}
            placeholderColor={colors.tile}
            fallback={bottle}
          />
        ) : (
          bottle
        )}
        {isWish ? (
          <View style={[styles.tag, { backgroundColor: palette.tileTag }]}>
            <Feather name="heart" size={11} color={palette.onAccent} />
            <Text
              style={[styles.tagLabel, { color: palette.onAccent, fontFamily: fonts.bodyBold }]}
            >
              {messages.productCard.wish}
            </Text>
          </View>
        ) : routines ? (
          <View style={[styles.tag, { backgroundColor: palette.tileTag }]}>
            {routines === 'evening' ? null : (
              <SunIcon color={palette.onAccent} size={14} strokeWidth={2} />
            )}
            {routines === 'morning' ? null : (
              <MoonIcon color={palette.onAccent} size={14} strokeWidth={2} />
            )}
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text
          numberOfLines={1}
          style={[styles.brand, { color: palette.textMuted, fontFamily: fonts.bodyBold }]}
        >
          {product.brand}
        </Text>
        <Text
          numberOfLines={2}
          android_hyphenationFrequency={nameHyphenation(product.name)}
          style={[styles.name, { color: palette.text, fontFamily: fonts.bodySemiBold }]}
        >
          {product.name}
        </Text>
        {bar ? (
          <View style={styles.bar}>
            <ShelfLifeBar progress={bar.progress} highlight={bar.highlight} height={5} />
          </View>
        ) : null}
        <Text
          numberOfLines={2}
          style={[
            styles.status,
            {
              color: bar?.highlight ? palette.warning : palette.textMuted,
              fontFamily: fonts.bodySemiBold,
            },
          ]}
        >
          {status}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.productCard,
  },
  tile: {
    height: 128,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: spacing.lg,
    borderTopLeftRadius: radii.productCard,
    borderTopRightRadius: radii.productCard,
    // Clips a full-tile photo to the card's rounded top.
    overflow: 'hidden',
  },
  tag: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: 9,
    paddingVertical: spacing.xxs,
    borderRadius: radii.pill,
  },
  tagLabel: {
    fontSize: fontSizes.label,
    lineHeight: 14,
  },
  ground: {
    marginTop: 3,
  },
  body: {
    gap: 3,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  brand: {
    minHeight: 14,
    fontSize: fontSizes.label,
    lineHeight: 14,
    letterSpacing: 0.88,
    textTransform: 'uppercase',
  },
  name: {
    minHeight: 38,
    fontSize: fontSizes.body,
    lineHeight: 18.75,
  },
  bar: {
    marginTop: spacing.xxs,
  },
  status: {
    marginTop: 3,
    fontSize: fontSizes.kicker,
    lineHeight: 16,
  },
});

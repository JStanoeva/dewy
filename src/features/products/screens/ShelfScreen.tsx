import Feather from '@expo/vector-icons/Feather';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import {
  CategoryChips,
  categoryFilterOptions,
  type CategoryFilter,
} from '@/features/products/components/CategoryChips';
import { ProductCard } from '@/features/products/components/ProductCard';
import { useProducts, useProductUses } from '@/features/products/hooks/useProducts';
import type { Product, ProductStatus } from '@/features/products/types';
import { needsAttention } from '@/features/products/utils/needsAttention';
import { getShelfLife } from '@/features/products/utils/shelfLife';
import {
  defaultLowUsesThreshold,
  getUsesLeft,
  isRunningLow,
} from '@/features/products/utils/usesLeft';
import { useProfile } from '@/features/profile/hooks/useProfile';
import { useRoutineSteps } from '@/features/routines/hooks/useRoutineSteps';
import { useLocalToday } from '@/hooks/useLocalToday';
import type { RootStackParamList, ShelfStackParamList } from '@/navigation/types';
import { useDewyTheme } from '@/theme/ThemeProvider';
import {
  fixedWidthMaxFontScale,
  fonts,
  fontSizes,
  letterSpacings,
  minTouchTarget,
  radii,
  spacing,
} from '@/theme/tokens';

const gridGap = spacing.lg;
const titleLineHeight = fontSizes.titleLarge * 1.1;

// The chip row's categories, or the Needs attention circle's list, which no chip shares.
type ShelfFilter = CategoryFilter | 'attention';

type ShelfScreenProps = CompositeScreenProps<
  NativeStackScreenProps<ShelfStackParamList, 'Shelf'>,
  NativeStackScreenProps<RootStackParamList>
>;

function countLabel(count: number) {
  return `${count} ${count === 1 ? 'product' : 'products'}`;
}

function attentionLabel(count: number, caughtUp: boolean) {
  if (caughtUp) {
    return 'No products need attention';
  }
  return count === 1 ? '1 product needs attention' : `${count} products need attention`;
}

export function ShelfScreen({ navigation, route }: ShelfScreenProps) {
  const { palette } = useDewyTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const products = useProducts();
  // Only feeds the AM / PM tags, so the shelf shows no loading or error state for it.
  const routineSteps = useRoutineSteps();
  // A failed count shows no running low; only the emptied Needs attention view waits for it.
  const productUses = useProductUses();
  const lowThreshold = useProfile().data?.lowUsesThreshold ?? defaultLowUsesThreshold;
  const [chosenStatus, setChosenStatus] = useState<ProductStatus>('owned');
  const [chosenFilter, setChosenFilter] = useState<ShelfFilter>('all');
  // A Profile tile's view wins until the switch, a chip or the circle is touched, so the same tile works again.
  const initialTab = route.params?.initialTab;
  const status = initialTab ?? chosenStatus;
  const filter: ShelfFilter = initialTab ? (route.params?.initialFilter ?? 'all') : chosenFilter;
  const [refreshing, setRefreshing] = useState(false);

  const today = useLocalToday();
  const owned = products.data?.filter((product) => product.status === 'owned') ?? [];
  const ownedCount = owned.length;
  const wishlistCount = (products.data?.length ?? 0) - ownedCount;
  const expiringCount = owned.filter(
    (product) => getShelfLife(product.openedOn, product.paoMonths, today)?.isExpiringSoon,
  ).length;

  function usesLeftOf(product: Product) {
    if (product.status !== 'owned' || !productUses.data) {
      return null;
    }
    return getUsesLeft(product, productUses.data[product.id] ?? 0);
  }

  const lowCount = owned.filter((product) => {
    const usesLeft = usesLeftOf(product);
    return usesLeft !== null && isRunningLow(usesLeft, lowThreshold);
  }).length;
  const ownedSummary = [
    countLabel(ownedCount),
    expiringCount > 0 ? `${expiringCount} expiring` : null,
    lowCount > 0 ? `${lowCount} running low` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  // The circle's number and its list are the same array, the rule Me's tile counts with.
  const attentionProducts = owned.filter((product) =>
    needsAttention(product, productUses.data, lowThreshold, today),
  );
  const attentionOn = filter === 'attention';
  // Like "All caught up" below, the tick waits until running low could be checked.
  const caughtUp = attentionProducts.length === 0 && productUses.data !== undefined;
  const showAttention =
    products.data !== undefined &&
    status === 'owned' &&
    (attentionProducts.length > 0 || attentionOn);
  const visible = attentionOn
    ? attentionProducts
    : (products.data ?? []).filter(
        (product) => product.status === status && (filter === 'all' || product.category === filter),
      );
  const cardWidth = (width - spacing.screen * 2 - gridGap) / 2;

  function handleStatusChange(next: ProductStatus) {
    if (next === status) {
      return;
    }
    setChosenStatus(next);
    setChosenFilter('all');
    navigation.setParams({ initialTab: undefined, initialFilter: undefined });
  }

  function handleFilterChange(next: ShelfFilter) {
    setChosenStatus(status);
    setChosenFilter(next);
    navigation.setParams({ initialTab: undefined, initialFilter: undefined });
  }

  // Local state, so the spinner only shows for a pull and not for background refetches.
  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([products.refetch(), routineSteps.refetch(), productUses.refetch()]);
    setRefreshing(false);
  }

  // The chip row runs edge to edge, so only the other parts carry the screen inset.
  const header = (
    <View style={visible.length > 0 && styles.headerAboveGrid}>
      <View style={styles.inset}>
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
            Your <Text style={[styles.titleItalic, { color: palette.emphasis }]}>shelf</Text>
          </Text>
          {showAttention ? (
            <Pressable
              accessibilityRole="togglebutton"
              accessibilityLabel={attentionLabel(attentionProducts.length, caughtUp)}
              accessibilityHint={attentionOn ? 'Shows all products' : 'Shows only these products'}
              accessibilityState={{ checked: attentionOn }}
              onPress={() => handleFilterChange(attentionOn ? 'all' : 'attention')}
              style={({ pressed }) => [
                styles.attention,
                {
                  backgroundColor: attentionOn ? palette.ink : palette.attentionTile,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              {caughtUp ? (
                <Feather name="check" size={20} color={palette.background} />
              ) : (
                <Text
                  maxFontSizeMultiplier={fixedWidthMaxFontScale}
                  style={[
                    styles.attentionCount,
                    { color: attentionOn ? palette.background : palette.text },
                  ]}
                >
                  {attentionProducts.length}
                </Text>
              )}
            </Pressable>
          ) : null}
        </View>
        {products.data ? (
          <>
            <Text style={[styles.summary, { color: palette.textMuted }]}>
              {status === 'wishlist'
                ? `${countLabel(wishlistCount)} you have your eye on`
                : ownedSummary}
            </Text>
            <View style={styles.segmented}>
              <SegmentedControl
                options={[
                  { value: 'owned', label: 'Owned', count: ownedCount },
                  { value: 'wishlist', label: 'Wishlist', count: wishlistCount },
                ]}
                value={status}
                onChange={handleStatusChange}
              />
            </View>
          </>
        ) : null}
      </View>
      {products.data ? (
        <View style={styles.chips}>
          <CategoryChips
            key={status}
            options={categoryFilterOptions}
            value={attentionOn ? undefined : filter}
            onChange={handleFilterChange}
            revealSelected
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <Screen edges={['left', 'right']} statusBarBackdrop>
      <FlatList
        data={visible}
        keyExtractor={(product) => product.id}
        numColumns={2}
        renderItem={({ item }) => (
          <ProductCard
            product={item}
            routinePeriods={
              routineSteps.data
                ?.filter((step) => step.productId === item.id)
                .map((step) => step.period) ?? []
            }
            usesLeft={usesLeftOf(item)}
            lowThreshold={lowThreshold}
            width={cardWidth}
            today={today}
            onPress={() => navigation.navigate('ProductDetails', { productId: item.id })}
          />
        )}
        extraData={[today, routineSteps.data, productUses.data]}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={styles.inset}>
            {!products.data ? (
              products.isError ? (
                <ErrorState
                  message="We couldn't load your shelf. Check your connection and try again."
                  onRetry={() => products.refetch()}
                  retrying={products.isFetching}
                />
              ) : (
                <LoadingState />
              )
            ) : !attentionOn ? (
              <EmptyState
                title="Nothing here yet"
                message="Add a product and it will show up on this shelf."
                action={{
                  label: 'Add a product',
                  onPress: () => navigation.navigate('ProductForm', { status }),
                }}
              />
            ) : productUses.data ? (
              // Only claimed once running low could be checked; a failed refetch keeps its counts.
              <EmptyState
                title="All caught up"
                message="Nothing on your shelf is expiring soon or running low."
                action={{ label: 'Show all products', onPress: () => handleFilterChange('all') }}
              />
            ) : productUses.isError ? (
              <ErrorState
                message="We couldn't check what's running low. Check your connection and try again."
                onRetry={() => productUses.refetch()}
                retrying={productUses.isFetching}
              />
            ) : (
              <LoadingState />
            )}
          </View>
        }
        ItemSeparatorComponent={RowGap}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing && products.data !== undefined}
            onRefresh={handleRefresh}
            colors={[palette.primary]}
            progressBackgroundColor={palette.surface}
            progressViewOffset={insets.top}
            tintColor={palette.primary}
          />
        }
      />
    </Screen>
  );
}

function RowGap() {
  return <View style={styles.rowGap} />;
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingTop: 56,
    paddingBottom: spacing.screen,
  },
  inset: {
    paddingHorizontal: spacing.screen,
  },
  headerAboveGrid: {
    marginBottom: 18,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  title: {
    flex: 1,
    overflow: 'visible',
    fontFamily: fonts.display,
    fontSize: fontSizes.titleLarge,
    lineHeight: titleLineHeight,
    letterSpacing: letterSpacings.title,
  },
  attention: {
    alignSelf: 'center',
    width: minTouchTarget,
    height: minTouchTarget,
    // Pulled into the title's line, so showing or hiding it never moves the summary below.
    marginVertical: (titleLineHeight - minTouchTarget) / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  attentionCount: {
    fontFamily: fonts.display,
    fontSize: fontSizes.subSection,
  },
  titleItalic: {
    fontFamily: fonts.displayItalic,
  },
  summary: {
    marginTop: spacing.xxs,
    fontFamily: fonts.body,
    fontSize: fontSizes.secondary,
  },
  segmented: {
    marginTop: 18,
  },
  chips: {
    marginTop: spacing.lg,
  },
  row: {
    gap: gridGap,
    paddingHorizontal: spacing.screen,
  },
  rowGap: {
    height: gridGap,
  },
});

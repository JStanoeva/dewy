import Feather from '@expo/vector-icons/Feather';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { randomUUID } from 'expo-crypto';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { BottleIllustration } from '@/components/BottleIllustration';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { Screen } from '@/components/Screen';
import { ActiveChips } from '@/features/products/components/ActiveChips';
import { ProductActionsSheet } from '@/features/products/components/ProductActionsSheet';
import { ProductPhoto } from '@/features/products/components/ProductPhoto';
import { RitualTips } from '@/features/products/components/RitualTips';
import { AmountLeft } from '@/features/products/components/AmountLeft';
import { ShelfLifeCard } from '@/features/products/components/ShelfLifeCard';
import {
  useAddToWishlist,
  useDeleteProduct,
  useMoveToShelf,
  useSetFavorite,
} from '@/features/products/hooks/useProductMutations';
import { useProduct } from '@/features/products/hooks/useProducts';
import type { Product } from '@/features/products/types';
import {
  nameHyphenation,
  noteLines,
  productInitials,
  splitLastWord,
} from '@/features/products/utils/productLabels';
import { usesPerWeek } from '@/features/products/utils/usesLeft';
import { useRoutineSteps } from '@/features/routines/hooks/useRoutineSteps';
import { routineMemberships } from '@/features/routines/utils/routineMembership';
import { getProductTips } from '@/features/routines/utils/ritualTips';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useMessages } from '@/i18n/useMessages';
import { MoonIcon, SunIcon } from '@/navigation/TabIcons';
import type { RootStackParamList } from '@/navigation/types';
import { bottleColorsFor, photoScrim } from '@/theme/bottleColors';
import { getRitualDate, type Period } from '@/theme/period';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import {
  descenderRoom,
  fontSizes,
  letterSpacings,
  minTouchTarget,
  radii,
  spacing,
} from '@/theme/tokens';
import type { LocalDate } from '@/utils/localDate';

type ProductDetailsScreenProps = NativeStackScreenProps<RootStackParamList, 'ProductDetails'>;

// Artboard geometry: a 360 hero with its buttons at y 52, and the sheet starting over it at y 328.
const heroHeight = 360;
const topRowTop = 52;
const sheetTop = 328;
// Scrolling slides the sheet up over the hero until it docks just below the back button.
const sheetDockTop = topRowTop + minTouchTarget + spacing.md;
const chipHeight = 34;
const chipHitSlop = (minTouchTarget - chipHeight) / 2;
// Long enough for Android to take the closed sheet off the screen before its dialog opens.
const wishlistNoticeDelayMs = 300;

type WishlistNotice = { added: boolean; copyId: string; copyName: string };

export function ProductDetailsScreen({ navigation, route }: ProductDetailsScreenProps) {
  const { palette } = useDewyTheme();
  const messages = useMessages();
  const product = useProduct(route.params.productId);
  const today = useLocalToday();

  if (product.data) {
    // The key starts fresh when a nudge's tap swaps this screen to another product.
    return (
      <ProductDetailsContent
        key={product.data.id}
        product={product.data}
        today={today}
        navigation={navigation}
      />
    );
  }

  return (
    <Screen edges={['left', 'right']}>
      <View style={styles.plainTopRow}>
        <BackButton
          onPress={() => navigation.goBack()}
          backgroundColor={palette.surface}
          color={palette.text}
          boxShadow={palette.iconButtonShadow}
        />
      </View>
      <View style={styles.stateInset}>
        {product.data === null ? (
          <EmptyState
            title={messages.product.gone}
            message={messages.product.goneText}
            action={{ label: messages.common.back, onPress: () => navigation.goBack() }}
          />
        ) : product.isError ? (
          <ErrorState
            message={messages.product.loadFailed}
            onRetry={() => product.refetch()}
            retrying={product.isFetching}
          />
        ) : (
          <LoadingState />
        )}
      </View>
    </Screen>
  );
}

type ProductDetailsContentProps = {
  product: Product;
  today: LocalDate;
  navigation: ProductDetailsScreenProps['navigation'];
};

function ProductDetailsContent({ product, today, navigation }: ProductDetailsContentProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const insets = useSafeAreaInsets();
  const [sheetOpen, setSheetOpen] = useState(false);
  const setFavorite = useSetFavorite();
  const moveToShelf = useMoveToShelf();
  const addToWishlist = useAddToWishlist();
  const deleteProduct = useDeleteProduct();
  // isPending only changes on the next render, so two taps in one frame would both delete.
  const deletingNow = useRef(false);
  const addingNow = useRef(false);
  // One id per copy: a retry after a lost answer sends it again, and a success starts a new one.
  const wishlistCopyId = useRef<string | null>(null);
  const [wishlistNotice, setWishlistNotice] = useState<WishlistNotice | null>(null);
  const isFocused = useIsFocused();
  const routineSteps = useRoutineSteps();
  const memberships = routineSteps.data && routineMemberships(routineSteps.data, product.id);
  const inRoutine = memberships && memberships.length > 0;
  const tips = routineSteps.data ? getProductTips(routineSteps.data, product.id) : [];
  const colors = bottleColorsFor(product.id);
  const category = messages.categories[product.category];
  const title = splitLastWord(product.name);
  const notes = noteLines(product.notes);
  const heroArt = (
    <>
      <View style={[styles.heroCircle, { backgroundColor: palette.peach }]} />
      <View style={styles.bottle}>
        <BottleIllustration
          shape={product.packaging}
          colors={colors}
          size="hero"
          monogram={productInitials(product.name)}
        />
        <Svg width={130} height={12} style={styles.ground}>
          <Ellipse cx={65} cy={6} rx={65} ry={6} fill={palette.tileGroundShadow} />
        </Svg>
      </View>
    </>
  );

  const deleting = deleteProduct.isPending || deleteProduct.isSuccess;

  // Android's dialog opened over a sheet still on screen kept it there until OK, so it waits for the sheet to go and Details to show.
  useEffect(() => {
    if (!wishlistNotice || sheetOpen || !isFocused) {
      return;
    }
    const timer = setTimeout(() => {
      setWishlistNotice(null);
      // View it pushes the copy's Details, so Back returns here.
      Alert.alert(
        wishlistNotice.added ? messages.product.added : messages.product.alreadyAdded,
        wishlistNotice.added
          ? messages.product.addedText(wishlistNotice.copyName)
          : messages.product.alreadyAddedText(wishlistNotice.copyName),
        [
          {
            text: messages.product.view,
            onPress: () => navigation.push('ProductDetails', { productId: wishlistNotice.copyId }),
          },
          { text: messages.common.ok },
        ],
      );
    }, wishlistNoticeDelayMs);
    return () => clearTimeout(timer);
  }, [wishlistNotice, sheetOpen, isFocused, navigation, messages]);

  function toggleFavorite() {
    if (setFavorite.isPending || deleting) {
      return;
    }
    setFavorite.mutate({ id: product.id, isFavorite: !product.isFavorite });
  }

  // Only old errors are cleared: resetting a running mutation would drop its result.
  function openSheet() {
    if (moveToShelf.isError) {
      moveToShelf.reset();
    }
    if (addToWishlist.isError) {
      addToWishlist.reset();
    }
    if (deleteProduct.isError) {
      deleteProduct.reset();
    }
    setSheetOpen(true);
  }

  function openEdit() {
    if (deleting) {
      return;
    }
    setSheetOpen(false);
    navigation.navigate('ProductForm', { productId: product.id });
  }

  // Details is a root screen, so it pops back to the tabs instead of pushing a second Main.
  function openRoutine(period: Period) {
    navigation.popTo('Main', {
      screen: 'RoutinesTab',
      params: { screen: 'Routines', params: { period } },
    });
  }

  // A failure reopens the sheet with its error while Details is in view; otherwise an Alert says it.
  function moveProductToShelf() {
    if (moveToShelf.isPending) {
      return;
    }
    if (deleteProduct.isError) {
      deleteProduct.reset();
    }
    let shownInSheet = false;
    moveToShelf
      .mutateAsync(product.id, {
        onSuccess: () => setSheetOpen(false),
        onError: () => {
          if (navigation.isFocused()) {
            setSheetOpen(true);
            shownInSheet = true;
          }
        },
      })
      .catch(() => {
        // These callbacks stop once this content unmounts; the promise does not, so a user who left still hears of it.
        if (!shownInSheet) {
          Alert.alert(
            messages.product.moveFailedFor(product.name),
            messages.common.checkConnection,
            [{ text: messages.common.ok }],
          );
        }
      });
  }

  function addProductToWishlist() {
    if (addToWishlist.isPending || addingNow.current) {
      return;
    }
    if (deleteProduct.isError) {
      deleteProduct.reset();
    }
    addingNow.current = true;
    wishlistCopyId.current ??= randomUUID();
    let shownInSheet = false;
    addToWishlist
      .mutateAsync(
        { id: wishlistCopyId.current, product, trackedFrom: getRitualDate() },
        {
          onSuccess: ({ added, product: copy }) => {
            addingNow.current = false;
            wishlistCopyId.current = null;
            setSheetOpen(false);
            setWishlistNotice({ added, copyId: copy.id, copyName: copy.name });
          },
          onError: () => {
            addingNow.current = false;
            if (navigation.isFocused()) {
              setSheetOpen(true);
              shownInSheet = true;
            }
          },
        },
      )
      .catch(() => {
        if (!shownInSheet) {
          Alert.alert(
            messages.product.addFailedFor(product.name),
            messages.common.checkConnection,
            [{ text: messages.common.ok }],
          );
        }
      });
  }

  function deleteForGood() {
    if (deleting || deletingNow.current) {
      return;
    }
    if (moveToShelf.isError) {
      moveToShelf.reset();
    }
    if (addToWishlist.isError) {
      addToWishlist.reset();
    }
    deletingNow.current = true;
    let shownInSheet = false;
    deleteProduct
      .mutateAsync(product.id, {
        onSuccess: () => {
          setSheetOpen(false);
          if (navigation.isFocused()) {
            navigation.goBack();
          }
        },
        onError: () => {
          deletingNow.current = false;
          if (navigation.isFocused()) {
            setSheetOpen(true);
            shownInSheet = true;
          }
        },
      })
      .catch(() => {
        if (!shownInSheet) {
          Alert.alert(
            messages.product.deleteFailedFor(product.name),
            messages.common.checkConnection,
            [{ text: messages.common.ok }],
          );
        }
      });
  }

  return (
    <Screen edges={['left', 'right']} statusBarStyle={colors.statusBar}>
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        pointerEvents="none"
        style={[styles.hero, { backgroundColor: colors.tile }]}
      >
        {product.photoPath ? (
          <ProductPhoto
            path={product.photoPath}
            style={StyleSheet.absoluteFill}
            placeholderColor={colors.tile}
            fallback={heroArt}
            overlay={<HeroPhotoScrim />}
          />
        ) : (
          heroArt
        )}
      </View>

      <View style={styles.sheetFrame}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroSpacer} />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: palette.background,
                paddingBottom: spacing.screen + insets.bottom,
              },
            ]}
          >
            <View>
              <Text
                style={[styles.kicker, { color: palette.textMuted, fontFamily: fonts.bodyBold }]}
              >
                {product.brand ? `${category} · ${product.brand}` : category}
              </Text>
              <Text
                accessibilityRole="header"
                android_hyphenationFrequency={nameHyphenation(product.name)}
                style={[styles.title, { color: palette.text, fontFamily: fonts.display }]}
              >
                {title.head}
                <Text style={{ color: palette.emphasis, fontFamily: fonts.displayItalic }}>
                  {title.last}
                </Text>
              </Text>
              <View style={styles.chips}>
                {memberships?.map(({ period, stepNumber }) => (
                  <RoutineChip
                    key={period}
                    period={period}
                    stepNumber={stepNumber}
                    onPress={() => openRoutine(period)}
                  />
                ))}
                <View style={[styles.statusChip, { backgroundColor: palette.plum }]}>
                  <Text
                    style={[
                      styles.chipLabel,
                      { color: palette.onPlum, fontFamily: fonts.bodySemiBold },
                    ]}
                  >
                    {messages.product.status[product.status]}
                  </Text>
                </View>
              </View>
            </View>

            <ShelfLifeCard
              product={product}
              today={today}
              onAddOpenedDate={
                product.status === 'owned' && !product.openedOn && !deleting ? openEdit : undefined
              }
            >
              {product.status === 'owned' ? (
                <AmountLeft
                  product={product}
                  perWeek={usesPerWeek(
                    routineSteps.data?.filter((step) => step.productId === product.id) ?? [],
                  )}
                  canAdjust={!deleting}
                />
              ) : null}
            </ShelfLifeCard>

            {product.actives.length > 0 ? (
              <View>
                <Text
                  accessibilityRole="header"
                  style={[
                    styles.sectionLabel,
                    { color: palette.textMuted, fontFamily: fonts.bodyBold },
                  ]}
                >
                  {messages.product.actives}
                </Text>
                <ActiveChips values={product.actives} />
              </View>
            ) : null}

            {tips.length > 0 ? <RitualTips tips={tips} /> : null}

            {notes.length > 0 ? (
              <View
                style={[
                  styles.notes,
                  { backgroundColor: palette.surface, boxShadow: palette.cardShadow },
                ]}
              >
                {notes.map((line, index) => (
                  <View
                    key={index}
                    style={[
                      styles.noteRow,
                      index < notes.length - 1 && [
                        styles.noteDivider,
                        { borderBottomColor: palette.divider },
                      ],
                    ]}
                  >
                    <View
                      importantForAccessibility="no-hide-descendants"
                      accessibilityElementsHidden
                      style={[styles.noteIcon, { backgroundColor: palette.lilac }]}
                    >
                      <CheckIcon color={palette.plum} />
                    </View>
                    <Text
                      style={[styles.noteText, { color: palette.text, fontFamily: fonts.body }]}
                    >
                      {line}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </View>

      <View style={styles.topRow}>
        <BackButton
          onPress={() => navigation.goBack()}
          backgroundColor={palette.heroButton}
          color={palette.onAccent}
        />
        <View style={styles.topActions}>
          <HeroButton
            label={messages.product.favourite}
            selected={product.isFavorite}
            onPress={toggleFavorite}
          >
            <HeartIcon color={palette.berry} filled={product.isFavorite} />
          </HeroButton>
          <HeroButton label={messages.product.moreOptions} onPress={openSheet}>
            <MoreIcon color={palette.onAccent} />
          </HeroButton>
        </View>
      </View>

      {sheetOpen ? (
        <ProductActionsSheet
          product={product}
          inRoutine={inRoutine}
          moving={moveToShelf.isPending}
          adding={addToWishlist.isPending}
          deleting={deleting}
          moveFailed={moveToShelf.isError}
          addFailed={addToWishlist.isError}
          deleteFailed={deleteProduct.isError}
          onClose={() => setSheetOpen(false)}
          onEdit={openEdit}
          onMoveToShelf={moveProductToShelf}
          onAddToWishlist={addProductToWishlist}
          onDelete={deleteForGood}
        />
      ) : null}
    </Screen>
  );
}

type HeroButtonProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  children: ReactNode;
};

function HeroButton({ label, selected, onPress, children }: HeroButtonProps) {
  const { palette } = useDewyTheme();
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'togglebutton'}
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.roundButton,
        { backgroundColor: palette.heroButton, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      {children}
    </Pressable>
  );
}

type RoutineChipProps = {
  period: Period;
  stepNumber: number;
  onPress: () => void;
};

function RoutineChip({ period, stepNumber, onPress }: RoutineChipProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const { periods, product } = useMessages();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={product.stepLabel[period](stepNumber)}
      accessibilityHint={product.opensRitual[period]}
      hitSlop={{ top: chipHitSlop, bottom: chipHitSlop }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.routineChip,
        {
          backgroundColor: palette.surface,
          boxShadow: palette.routineChipShadow,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      {period === 'morning' ? (
        <SunIcon color={palette.rose} size={16} strokeWidth={2} />
      ) : (
        <MoonIcon color={palette.rose} size={16} strokeWidth={2} />
      )}
      <Text style={[styles.chipLabel, { color: palette.text, fontFamily: fonts.bodySemiBold }]}>
        {product.step(periods[period], stepNumber)}
      </Text>
    </Pressable>
  );
}

// A photo can be any colour, so the status bar turns light over a soft dark fade while it shows.
function HeroPhotoScrim() {
  return (
    <>
      <StatusBar style="light" />
      <Svg width="100%" height={140} style={styles.scrim}>
        <Defs>
          <LinearGradient id="heroScrim" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={photoScrim} stopOpacity={0.45} />
            <Stop offset="1" stopColor={photoScrim} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#heroScrim)" />
      </Svg>
    </>
  );
}

function HeartIcon({ color, filled }: { color: string; filled: boolean }) {
  return (
    <Svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill={filled ? color : 'none'}
      stroke={color}
      strokeWidth={1.9}
      strokeLinejoin="round"
    >
      <Path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
    </Svg>
  );
}

function MoreIcon({ color }: { color: string }) {
  return (
    <Svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={3}
      strokeLinecap="round"
    >
      <Path d="M5 12h.01M12 12h.01M19 12h.01" />
    </Svg>
  );
}

type BackButtonProps = {
  onPress: () => void;
  backgroundColor: string;
  color: string;
  boxShadow?: string;
};

function BackButton({ onPress, backgroundColor, color, boxShadow }: BackButtonProps) {
  const { common } = useMessages();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={common.back}
      onPress={onPress}
      style={({ pressed }) => [
        styles.roundButton,
        { backgroundColor, boxShadow, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Feather name="chevron-left" size={20} color={color} />
    </Pressable>
  );
}

function CheckIcon({ color }: { color: string }) {
  return (
    <Svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Path d="M5 12.5l4.5 4.5L19 7.5" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  plainTopRow: {
    marginTop: topRowTop,
    paddingHorizontal: spacing.xxl,
  },
  stateInset: {
    paddingHorizontal: spacing.screen,
  },
  hero: {
    height: heroHeight,
    overflow: 'hidden',
  },
  heroCircle: {
    position: 'absolute',
    top: 70,
    left: '50%',
    width: 240,
    height: 240,
    marginLeft: -120,
    borderRadius: 120,
    opacity: 0.55,
  },
  bottle: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 48,
    alignItems: 'center',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  ground: {
    marginTop: spacing.snug,
  },
  topRow: {
    position: 'absolute',
    top: topRowTop,
    left: spacing.xxl,
    right: spacing.xxl,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  roundButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  // Its rounded top keeps the docked sheet's corners while the content scrolls underneath.
  sheetFrame: {
    position: 'absolute',
    top: sheetDockTop,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
  },
  scrollContent: {
    flexGrow: 1,
  },
  heroSpacer: {
    height: sheetTop - sheetDockTop,
  },
  sheet: {
    flexGrow: 1,
    gap: spacing.xl,
    paddingTop: 28,
    paddingHorizontal: spacing.screen,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
  },
  kicker: {
    fontSize: fontSizes.kicker,
    letterSpacing: letterSpacings.kicker,
    textTransform: 'uppercase',
  },
  title: {
    overflow: 'visible',
    paddingBottom: descenderRoom,
    marginBottom: -descenderRoom,
    marginTop: spacing.snug,
    fontSize: fontSizes.formTitle,
    lineHeight: fontSizes.formTitle * 1.1,
    letterSpacing: letterSpacings.title,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  routineChip: {
    height: chipHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.snug,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
  },
  statusChip: {
    height: chipHeight,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
  },
  chipLabel: {
    fontSize: fontSizes.meta,
  },
  sectionLabel: {
    fontSize: fontSizes.meta,
    letterSpacing: letterSpacings.section,
    textTransform: 'uppercase',
  },
  notes: {
    paddingVertical: spacing.snug,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.detailCard,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  noteDivider: {
    borderBottomWidth: 1,
  },
  noteIcon: {
    width: 32,
    height: 32,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  noteText: {
    flex: 1,
    fontSize: fontSizes.secondary,
    lineHeight: 18.9,
  },
});

import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { randomUUID } from 'expo-crypto';
import { useRef, useState } from 'react';
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { Keyboard, Pressable, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { DateField } from '@/components/DateField';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { FieldError } from '@/components/FieldError';
import { FormHeader, formHeaderBottom } from '@/components/FormHeader';
import { FormScrollView, type FormScrollViewHandle } from '@/components/FormScrollView';
import { FormTextField } from '@/components/FormTextField';
import { LoadingState } from '@/components/LoadingState';
import { MarkedText } from '@/components/MarkedText';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ActivePicker } from '@/features/products/components/ActivePicker';
import { AmountEstimateCard } from '@/features/products/components/AmountEstimateCard';
import { CategoryChips, categoryOptions } from '@/features/products/components/CategoryChips';
import { FullnessTiles } from '@/features/products/components/FullnessTiles';
import { PackagingPicker } from '@/features/products/components/PackagingPicker';
import {
  ProductPhotoField,
  type LabelStatus,
} from '@/features/products/components/ProductPhotoField';
import { SizeField } from '@/features/products/components/SizeField';
import { categoryDetails, paoMonthsOptions } from '@/features/products/constants';
import {
  useCreateProduct,
  useReadProductLabel,
  useUpdateProduct,
  useUploadProductPhoto,
} from '@/features/products/hooks/useProductMutations';
import { useProduct, useProductUses } from '@/features/products/hooks/useProducts';
import {
  earliestOpenedOn,
  productFormSchema,
  toProductFormValues,
  toSizeMl,
  type LabelReading,
  type ProductFormValues,
  type ProductInput,
} from '@/features/products/schemas/productSchema';
import type { Product, ProductPhotoValue, ProductStatus } from '@/features/products/types';
import { restartsCount } from '@/features/products/utils/usesLeft';
import { useMessages } from '@/i18n/useMessages';
import type { RootStackParamList } from '@/navigation/types';
import { getRitualDate } from '@/theme/period';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import {
  descenderRoom,
  fixedWidthMaxFontScale,
  fontSizes,
  letterSpacings,
  minTouchTarget,
  radii,
  spacing,
} from '@/theme/tokens';
import { parseLocalDate, todayLocalDate } from '@/utils/localDate';

type ProductFormScreenProps = NativeStackScreenProps<RootStackParamList, 'ProductForm'>;

const fieldOrder = [
  'name',
  'brand',
  'category',
  'openedOn',
  'paoMonths',
  'sizeMl',
  'notes',
] as const;

// The design leaves 28 under the button for the system bar; taller insets get a small gap instead.
const MIN_BOTTOM_SPACE = 28;

const earliestOpenedDate = parseLocalDate(earliestOpenedOn);

// Half the 6dp gap on each side keeps the tiles 44 wide on a 360dp phone without overlapping.
const paoTileSlop = { left: spacing.snug / 2, right: spacing.snug / 2 };
// The slop stays inside the 8dp gap above and the 18dp gap below, so it never takes the date field's taps.
const notOpenedSlop = { top: spacing.xs, bottom: 18, left: spacing.lg, right: spacing.lg };

export function ProductFormScreen({ navigation, route }: ProductFormScreenProps) {
  const productId = route.params?.productId;
  if (productId) {
    return <EditProduct productId={productId} navigation={navigation} />;
  }
  return (
    <ProductForm
      navigation={navigation}
      status={route.params?.status}
      lockStatus={route.params?.lockStatus}
    />
  );
}

type EditProductProps = {
  productId: string;
  navigation: ProductFormScreenProps['navigation'];
};

// The form reads its starting values once, so it mounts only after the product has loaded.
function EditProduct({ productId, navigation }: EditProductProps) {
  const { common, product: texts } = useMessages();
  const product = useProduct(productId);

  if (product.data) {
    return <ProductForm navigation={navigation} product={product.data} />;
  }

  return (
    <Screen edges={['left', 'right']}>
      <FormHeader title={texts.edit} onClose={() => navigation.goBack()} />
      <View style={styles.inset}>
        {product.data === null ? (
          <EmptyState
            title={texts.gone}
            message={texts.goneText}
            action={{ label: common.close, onPress: () => navigation.goBack() }}
          />
        ) : product.isError ? (
          <ErrorState
            message={texts.loadFailed}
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

type ProductFormProps = {
  navigation: ProductFormScreenProps['navigation'];
  product?: Product;
  status?: ProductStatus;
  lockStatus?: boolean;
};

// Null when the label had nothing new, or label reading is switched off: the line then stays blank.
type LabelOutcome = 'filled' | 'unread' | null;

function ProductForm({
  navigation,
  product,
  status: initialStatus,
  lockStatus = false,
}: ProductFormProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const { productForm } = messages;
  const insets = useSafeAreaInsets();
  const formRef = useRef<FormScrollViewHandle>(null);
  const openedRef = useRef<ViewInstance>(null);
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const uploadPhoto = useUploadProductPhoto();
  const readLabel = useReadProductLabel();
  const [photo, setPhoto] = useState<ProductPhotoValue | null>(
    product?.photoPath ? { kind: 'stored', path: product.photoPath } : null,
  );
  const [labelOutcome, setLabelOutcome] = useState<LabelOutcome>(null);
  // A retry after a failed save reuses the photo that already uploaded instead of sending it again.
  const uploaded = useRef<{ uri: string; path: string } | null>(null);
  // isSubmitting only changes on the next render, so two taps in one frame would both save.
  const submitting = useRef(false);
  // Every Save of one New product form sends the same id, so a retry can't add a second product.
  const [newProductId] = useState(randomUUID);

  const {
    control,
    handleSubmit,
    getValues,
    setError,
    setFocus,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues, unknown, ProductInput>({
    resolver: zodResolver(productFormSchema),
    defaultValues: product
      ? toProductFormValues(product)
      : {
          status: initialStatus ?? 'owned',
          name: '',
          brand: '',
          packaging: null,
          openedOn: todayLocalDate(),
          paoMonths: null,
          sizeMl: '',
          startFraction: 1,
          actives: [],
          notes: '',
        },
    shouldFocusError: false,
  });
  const status = useWatch({ control, name: 'status' });
  const openedOn = useWatch({ control, name: 'openedOn' });
  const pickedCategory = useWatch({ control, name: 'category' });
  const typedSize = toSizeMl(useWatch({ control, name: 'sizeMl' }));
  const pickedFraction = useWatch({ control, name: 'startFraction' });
  const productUses = useProductUses();
  // In Edit with no tile picked the count carries on: the saved fullness, minus the uses already ticked.
  const estimateFullness = pickedFraction ?? product?.startFraction ?? 1;
  let countedUses: number | 'counting' | 'failed' | undefined;
  if (product && pickedFraction === null) {
    if (productUses.data) {
      countedUses = productUses.data[product.id] ?? 0;
    } else {
      countedUses = productUses.isError ? 'failed' : 'counting';
    }
  }
  const isOwned = status === 'owned';
  // Stays busy after a successful save too, so a tap during the closing animation can't save twice.
  const saving = isSubmitting || createProduct.isSuccess || updateProduct.isSuccess;
  let labelStatus: LabelStatus | undefined;
  if (!product && photo?.kind === 'new') {
    labelStatus = readLabel.isPending ? 'reading' : (labelOutcome ?? 'idle');
  }

  function revealFocusedField() {
    formRef.current?.revealFocusedField();
  }

  // Checked when the answer arrives, so a field typed into during the read is never overwritten.
  function fillEmptyFields(reading: LabelReading | null): LabelOutcome {
    if (!reading) {
      return null;
    }
    const { name, brand, category, packaging, sizeMl } = reading;
    if (!name && !brand && !category && !packaging && sizeMl === null && !reading.actives.length) {
      return 'unread';
    }
    let filled = false;
    if (name && !getValues('name').trim()) {
      setValue('name', name, { shouldValidate: true });
      filled = true;
    }
    if (brand && !getValues('brand').trim()) {
      setValue('brand', brand, { shouldValidate: true });
      filled = true;
    }
    if (category && !getValues('category')) {
      setValue('category', category, { shouldValidate: true });
      filled = true;
    }
    // A filled packaging counts as picked, so a later Type change keeps it.
    if (packaging && getValues('packaging') === null) {
      setValue('packaging', packaging);
      filled = true;
    }
    if (sizeMl !== null && getValues('status') === 'owned' && !getValues('sizeMl').trim()) {
      setValue('sizeMl', String(sizeMl), { shouldValidate: true });
      filled = true;
    }
    if (reading.actives.length && !getValues('actives').length) {
      setValue('actives', reading.actives);
      filled = true;
    }
    return filled ? 'filled' : null;
  }

  // reset() drops the previous read's callbacks, so only the latest photo's answer can fill the form.
  function changePhoto(next: ProductPhotoValue | null) {
    setPhoto(next);
    readLabel.reset();
    setLabelOutcome(null);
    if (!product && next?.kind === 'new') {
      readLabel.mutate(next.uri, {
        onSuccess: (reading) => setLabelOutcome(fillEmptyFields(reading)),
        onError: () => setLabelOutcome('unread'),
      });
    }
  }

  async function photoPathToSave() {
    if (photo === null || photo.kind === 'stored') {
      return photo?.path ?? null;
    }
    if (uploaded.current?.uri === photo.uri) {
      return uploaded.current.path;
    }
    const path = await uploadPhoto.mutateAsync(photo.uri);
    uploaded.current = { uri: photo.uri, path };
    return path;
  }

  // The photo uploads first, so a failed upload saves nothing and the product is never half-saved.
  async function onSubmit(values: ProductInput) {
    // Runs only after validation passes, so a read still going can't change the form while it saves.
    readLabel.reset();
    // The fields lock while saving, so typing can't go on in a field the save has already read.
    Keyboard.dismiss();
    // Taken at save time, so a save just after the 05:00 rollover counts from the new ritual day.
    const ritualDate = getRitualDate();
    try {
      const photoPath = await photoPathToSave();
      if (product) {
        await updateProduct.mutateAsync({
          id: product.id,
          input: values,
          photoPath,
          previousPhotoPath: product.photoPath,
          trackedFrom: restartsCount(values) ? ritualDate : null,
        });
      } else {
        await createProduct.mutateAsync({
          id: newProductId,
          input: values,
          photoPath,
          trackedFrom: ritualDate,
        });
      }
    } catch {
      setError('root.server', { message: productForm.errors.saveFailed });
      return;
    }
    if (navigation.isFocused()) {
      navigation.goBack();
    }
  }

  // Text fields take focus on error; the type, date and PAO controls can't, so the form scrolls to them.
  function onInvalid(fieldErrors: FieldErrors<ProductFormValues>) {
    const first = fieldOrder.find((name) => fieldErrors[name]);
    // A field left focused would pull the form back to itself when an error line appears, and focusing it again does nothing.
    Keyboard.dismiss();
    if (first === 'name' || first === 'brand' || first === 'sizeMl' || first === 'notes') {
      setFocus(first);
    } else if (first === 'openedOn' || first === 'paoMonths') {
      formRef.current?.revealView(openedRef.current);
    } else {
      formRef.current?.scrollToTop();
    }
  }

  function submit() {
    if (saving || submitting.current) {
      return;
    }
    submitting.current = true;
    handleSubmit(onSubmit, onInvalid)().finally(() => {
      submitting.current = false;
    });
  }

  function markNotOpened() {
    Keyboard.dismiss();
    setValue('openedOn', null);
    clearErrors(['openedOn', 'paoMonths']);
  }

  return (
    <Screen edges={['left', 'right']}>
      <FormHeader
        title={product ? messages.product.edit : productForm.newProduct}
        onClose={() => navigation.goBack()}
      />

      <FormScrollView
        ref={formRef}
        topOffset={formHeaderBottom}
        contentContainerStyle={styles.content}
      >
        {/* TalkBack can still activate what pointerEvents blocks, so the fields leave its view while saving. */}
        <View
          // Always a native view, or the lock flicking on and off during a Save re-parents the fields and drops their focus.
          collapsable={false}
          pointerEvents={saving ? 'none' : 'auto'}
          importantForAccessibility={saving ? 'no-hide-descendants' : 'auto'}
          style={styles.fields}
        >
          <Text
            accessibilityRole="header"
            style={[styles.inset, styles.title, { color: palette.text, fontFamily: fonts.display }]}
          >
            <MarkedText markedStyle={{ color: palette.emphasis, fontFamily: fonts.displayItalic }}>
              {productForm.title}
            </MarkedText>
          </Text>

          {/* Editing never changes the status; only Move to shelf does. */}
          {product || lockStatus ? null : (
            <View style={styles.inset}>
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <SegmentedControl
                    options={[
                      { value: 'owned', label: productForm.status.owned },
                      { value: 'wishlist', label: productForm.status.wishlist },
                    ]}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            </View>
          )}

          <View style={styles.inset}>
            <ProductPhotoField
              value={photo}
              onChange={changePhoto}
              disabled={saving}
              labelStatus={labelStatus}
            />
          </View>

          <View style={[styles.inset, styles.nameRow]}>
            <Controller
              control={control}
              name="name"
              render={({ field, fieldState }) => (
                <FormTextField
                  ref={field.ref}
                  style={styles.half}
                  label={productForm.name}
                  placeholder={productForm.namePlaceholder}
                  returnKeyType="next"
                  submitBehavior="submit"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  onFocus={revealFocusedField}
                  onSubmitEditing={() => setFocus('brand')}
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="brand"
              render={({ field, fieldState }) => (
                <FormTextField
                  ref={field.ref}
                  style={styles.half}
                  label={productForm.brand}
                  placeholder={productForm.brandPlaceholder}
                  autoCapitalize="words"
                  returnKeyType="next"
                  submitBehavior="submit"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  onFocus={revealFocusedField}
                  onSubmitEditing={() => setFocus(isOwned ? 'sizeMl' : 'notes')}
                  error={fieldState.error?.message}
                />
              )}
            />
          </View>

          <View>
            <Text
              style={[
                styles.inset,
                styles.label,
                { color: palette.text, fontFamily: fonts.bodySemiBold },
              ]}
            >
              {productForm.type}
            </Text>
            <Controller
              control={control}
              name="category"
              render={({ field, fieldState }) => (
                <>
                  <View style={styles.chips}>
                    <CategoryChips
                      options={categoryOptions(messages)}
                      value={field.value}
                      onChange={(value) => {
                        // A field left focused would pull the form back to itself as this pick clears an error line.
                        Keyboard.dismiss();
                        field.onChange(value);
                      }}
                      shadow={false}
                      revealSelected
                    />
                  </View>
                  {fieldState.error ? (
                    <FieldError style={[styles.inset, styles.chipsError]}>
                      {fieldState.error.message}
                    </FieldError>
                  ) : null}
                </>
              )}
            />
          </View>

          <View style={[styles.inset, styles.packaging]}>
            <Text style={[styles.label, { color: palette.text, fontFamily: fonts.bodySemiBold }]}>
              <MarkedText markedStyle={{ color: palette.textMuted, fontFamily: fonts.bodyMedium }}>
                {productForm.packaging}
              </MarkedText>
            </Text>
            <Controller
              control={control}
              name="packaging"
              render={({ field }) => (
                <PackagingPicker
                  value={
                    field.value ?? (pickedCategory ? categoryDetails[pickedCategory].bottle : null)
                  }
                  onChange={field.onChange}
                />
              )}
            />
          </View>

          {isOwned ? (
            <View ref={openedRef} style={styles.inset}>
              <View style={styles.openedRow}>
                <Controller
                  control={control}
                  name="openedOn"
                  render={({ field, fieldState }) => (
                    <DateField
                      style={styles.dateColumn}
                      label={productForm.openedOn}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder={productForm.notOpened}
                      minimumDate={earliestOpenedDate}
                      maximumDate={new Date()}
                      invalid={fieldState.error !== undefined}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="paoMonths"
                  render={({ field }) => (
                    <View style={styles.paoColumn}>
                      <Text
                        style={[
                          styles.label,
                          { color: palette.text, fontFamily: fonts.bodySemiBold },
                        ]}
                      >
                        {productForm.useWithin}
                      </Text>
                      <View style={styles.paoGrid}>
                        {paoMonthsOptions.map((months) => {
                          const selected = field.value === months;
                          return (
                            <Pressable
                              key={months}
                              accessibilityRole="button"
                              hitSlop={paoTileSlop}
                              accessibilityLabel={messages.shelfLife.useWithinMonths(months)}
                              accessibilityState={{ selected }}
                              onPress={() => {
                                Keyboard.dismiss();
                                field.onChange(months);
                              }}
                              style={[
                                styles.paoTile,
                                { backgroundColor: selected ? palette.rose : palette.surface },
                              ]}
                            >
                              <Text
                                maxFontSizeMultiplier={fixedWidthMaxFontScale}
                                style={[
                                  styles.paoLabel,
                                  {
                                    color: selected ? palette.onAccent : palette.text,
                                    fontFamily: fonts.bodyBold,
                                  },
                                ]}
                              >
                                {months}M
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  )}
                />
              </View>
              {errors.openedOn ? (
                <FieldError style={styles.rowError}>{errors.openedOn.message}</FieldError>
              ) : null}
              {errors.paoMonths ? (
                <FieldError style={styles.rowError}>{errors.paoMonths.message}</FieldError>
              ) : null}
              {openedOn ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={notOpenedSlop}
                  onPress={markNotOpened}
                  style={styles.notOpened}
                >
                  <Text
                    style={[
                      styles.label,
                      { color: palette.emphasis, fontFamily: fonts.bodySemiBold },
                    ]}
                  >
                    {productForm.notOpenedYet}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {isOwned ? (
            <View style={styles.inset}>
              <View style={styles.openedRow}>
                <Controller
                  control={control}
                  name="sizeMl"
                  render={({ field, fieldState }) => (
                    <SizeField
                      ref={field.ref}
                      style={styles.sizeColumn}
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      onFocus={revealFocusedField}
                      onSubmitEditing={() => setFocus('notes')}
                      invalid={fieldState.error !== undefined}
                    />
                  )}
                />
                <View style={styles.fullnessColumn}>
                  <Text
                    style={[styles.label, { color: palette.text, fontFamily: fonts.bodySemiBold }]}
                  >
                    {productForm.howFull}
                  </Text>
                  <Controller
                    control={control}
                    name="startFraction"
                    render={({ field }) => (
                      <FullnessTiles
                        value={field.value}
                        onChange={field.onChange}
                        unselectedColor={palette.surface}
                        hitSlop={paoTileSlop}
                      />
                    )}
                  />
                </View>
              </View>
              {errors.sizeMl ? (
                <FieldError style={styles.rowError}>{errors.sizeMl.message}</FieldError>
              ) : null}
            </View>
          ) : null}

          {isOwned ? (
            <View style={styles.inset}>
              <AmountEstimateCard
                sizeMl={typedSize}
                fullness={estimateFullness}
                category={pickedCategory}
                counted={countedUses}
              />
            </View>
          ) : null}

          <View style={[styles.inset, styles.actives]}>
            <Text style={[styles.label, { color: palette.text, fontFamily: fonts.bodySemiBold }]}>
              <MarkedText markedStyle={{ color: palette.textMuted, fontFamily: fonts.bodyMedium }}>
                {productForm.actives}
              </MarkedText>
            </Text>
            <Controller
              control={control}
              name="actives"
              render={({ field }) => <ActivePicker value={field.value} onChange={field.onChange} />}
            />
            <Text
              style={[styles.activesHelp, { color: palette.textMuted, fontFamily: fonts.body }]}
            >
              {productForm.activesHelp}
            </Text>
          </View>

          <View style={styles.inset}>
            <Controller
              control={control}
              name="notes"
              render={({ field, fieldState }) => (
                <FormTextField
                  ref={field.ref}
                  label={productForm.notes}
                  placeholder={productForm.notesPlaceholder}
                  multiline
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  onFocus={revealFocusedField}
                  error={fieldState.error?.message}
                />
              )}
            />
          </View>
        </View>
      </FormScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom + spacing.xs, MIN_BOTTOM_SPACE) },
        ]}
      >
        {errors.root?.server ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[styles.formError, { color: palette.warning, fontFamily: fonts.bodyMedium }]}
          >
            {errors.root.server.message}
          </Text>
        ) : null}
        <AppButton
          pinned
          title={
            product
              ? messages.common.saveChanges
              : isOwned
                ? productForm.saveToShelf
                : productForm.saveToWishlist
          }
          loading={saving}
          onPress={submit}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.xxl,
    paddingBottom: spacing.screen,
  },
  fields: {
    gap: 18,
  },
  inset: {
    paddingHorizontal: spacing.screen,
  },
  title: {
    overflow: 'visible',
    paddingBottom: descenderRoom,
    marginBottom: -descenderRoom,
    fontSize: fontSizes.formTitle,
    lineHeight: fontSizes.formTitle * 1.1,
    letterSpacing: letterSpacings.title,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  half: {
    flex: 1,
  },
  label: {
    fontSize: fontSizes.meta,
  },
  packaging: {
    gap: spacing.xs,
  },
  chips: {
    marginTop: spacing.xs,
  },
  chipsError: {
    marginTop: spacing.snug,
  },
  openedRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
  },
  dateColumn: {
    width: 128,
  },
  paoColumn: {
    flex: 1,
    gap: spacing.snug,
  },
  sizeColumn: {
    width: 128,
  },
  fullnessColumn: {
    flex: 1,
    minWidth: 0,
    gap: spacing.snug,
  },
  actives: {
    gap: spacing.xs,
  },
  activesHelp: {
    fontSize: fontSizes.meta,
    lineHeight: 18.2,
  },
  paoGrid: {
    flexDirection: 'row',
    gap: spacing.snug,
  },
  paoTile: {
    flex: 1,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.tile,
  },
  paoLabel: {
    fontSize: fontSizes.secondary,
  },
  rowError: {
    marginTop: spacing.snug,
  },
  // 18 tall plus the 8 + 18 slop above and below makes a 44 target that fits the gaps exactly.
  notOpened: {
    alignSelf: 'flex-start',
    minHeight: 18,
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  footer: {
    gap: spacing.xs,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.screen,
  },
  formError: {
    fontSize: fontSizes.meta,
  },
});

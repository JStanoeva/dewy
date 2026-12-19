import Feather from '@expo/vector-icons/Feather';
import { zodResolver } from '@hookform/resolvers/zod';
import Slider from '@react-native-community/slider';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Controller, useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { Alert, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { FieldError } from '@/components/FieldError';
import { FormHeader, formHeaderBottom } from '@/components/FormHeader';
import { FormScrollView, type FormScrollViewHandle } from '@/components/FormScrollView';
import { LoadingState } from '@/components/LoadingState';
import { MarkedText } from '@/components/MarkedText';
import { Screen } from '@/components/Screen';
import { categoryDetails } from '@/features/products/constants';
import { useProducts } from '@/features/products/hooks/useProducts';
import type { Product } from '@/features/products/types';
import { nameHyphenation, splitLastWord } from '@/features/products/utils/productLabels';
import { ProductPicker } from '@/features/routines/components/ProductPicker';
import { RemoveStepSheet } from '@/features/routines/components/RemoveStepSheet';
import { RitualTiles } from '@/features/routines/components/RitualTiles';
import { WeekdaySelector } from '@/features/routines/components/WeekdaySelector';
import {
  useAddRoutineSteps,
  useMoveRoutineStep,
  useRemoveRoutineStep,
  useUpdateRoutineStep,
} from '@/features/routines/hooks/useRoutineMutations';
import { useRoutineStep, useRoutineSteps } from '@/features/routines/hooks/useRoutineSteps';
import {
  defaultDurationSeconds,
  routineStepFormSchema,
  toRoutineStepFormValues,
  type RoutineStepFormValues,
  type RoutineStepInput,
} from '@/features/routines/schemas/routineStepSchema';
import { createStepConflict } from '@/features/routines/services/routineService';
import type { RoutineStep } from '@/features/routines/types';
import {
  countedPeriods,
  daysTint,
  durationStops,
  everyDay,
  formatDuration,
  moveStepIds,
  nearestDurationStop,
  pickableProducts,
  productPeriods,
  waitChoices,
  waitOptions,
} from '@/features/routines/utils/stepOptions';
import { useMessages } from '@/i18n/useMessages';
import type { RootStackParamList } from '@/navigation/types';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import type { Period } from '@/theme/period';
import {
  descenderRoom,
  fixedWidthMaxFontScale,
  fontSizes,
  letterSpacings,
  minTouchTarget,
  radii,
  smallestDesignWidth,
  spacing,
} from '@/theme/tokens';

type RoutineStepFormScreenProps = NativeStackScreenProps<RootStackParamList, 'RoutineStepForm'>;
type Navigation = RoutineStepFormScreenProps['navigation'];

// The design leaves 28 under the button for the system bar; taller insets get a small gap instead.
const MIN_BOTTOM_SPACE = 28;

// Half the 6dp gap on each side, as on the "Use within" tiles.
const tileSlop = { left: spacing.snug / 2, right: spacing.snug / 2 };

export function RoutineStepFormScreen({ navigation, route }: RoutineStepFormScreenProps) {
  const { period, stepId } = route.params;
  if (stepId) {
    // A second quick tap on another row swaps the params, so the key remounts the form with that step.
    return <EditRoutineStep key={stepId} stepId={stepId} navigation={navigation} />;
  }
  return <NewRoutineStep period={period} navigation={navigation} />;
}

type NewRoutineStepProps = {
  period: Period;
  navigation: Navigation;
};

function NewRoutineStep({ period, navigation }: NewRoutineStepProps) {
  const messages = useMessages();
  const products = useProducts();
  const steps = useRoutineSteps();
  const pickable = products.data && steps.data ? pickableProducts(products.data, steps.data) : [];
  // Once the form has shown it stays, so adding the last product can't flash an empty state as it closes.
  const [formShown, setFormShown] = useState(false);
  if (!formShown && pickable.length > 0) {
    setFormShown(true);
  }

  if ((formShown || pickable.length > 0) && products.data && steps.data) {
    return <RoutineStepForm navigation={navigation} period={period} products={products.data} />;
  }

  function addProduct() {
    navigation.navigate('ProductForm', { status: 'owned' });
  }

  function retry() {
    if (products.isLoadingError) {
      products.refetch();
    }
    if (steps.isLoadingError) {
      steps.refetch();
    }
  }

  let body;
  if (products.data && steps.data) {
    body = products.data.some((product) => product.status === 'owned') ? (
      <EmptyState
        title={messages.stepForm.allUsed}
        message={messages.stepForm.allUsedText}
        action={{ label: messages.common.addProduct, onPress: addProduct }}
      />
    ) : (
      <EmptyState
        title={messages.routines.noProducts}
        message={messages.routines.noProductsText}
        action={{ label: messages.common.addProduct, onPress: addProduct }}
      />
    );
  } else if (products.isLoadingError || steps.isLoadingError) {
    body = (
      <ErrorState
        message={messages.shelf.loadFailed}
        onRetry={retry}
        retrying={products.isFetching || steps.isFetching}
      />
    );
  } else {
    body = <LoadingState />;
  }

  return (
    <Screen edges={['left', 'right']}>
      <FormHeader title={messages.stepForm.newStep} onClose={() => navigation.goBack()} />
      <View style={styles.inset}>{body}</View>
    </Screen>
  );
}

type EditRoutineStepProps = {
  stepId: string;
  navigation: Navigation;
};

// The form reads its starting values once, so it mounts only after the step has loaded.
function EditRoutineStep({ stepId, navigation }: EditRoutineStepProps) {
  const messages = useMessages();
  const step = useRoutineStep(stepId);

  if (step.data) {
    return <RoutineStepForm navigation={navigation} period={step.data.period} step={step.data} />;
  }

  return (
    <Screen edges={['left', 'right']}>
      <FormHeader title={messages.stepForm.editStep} onClose={() => navigation.goBack()} />
      <View style={styles.inset}>
        {step.data === null ? (
          <EmptyState
            title={messages.stepForm.stepGone}
            message={messages.stepForm.stepGoneText}
            action={{ label: messages.common.close, onPress: () => navigation.goBack() }}
          />
        ) : step.isError ? (
          <ErrorState
            message={messages.stepForm.loadFailed}
            onRetry={() => step.refetch()}
            retrying={step.isFetching}
          />
        ) : (
          <LoadingState />
        )}
      </View>
    </Screen>
  );
}

type RoutineStepFormProps = {
  navigation: Navigation;
  // The ritual New step starts ticked, or the ritual of the step in Edit.
  period: Period;
  // Set in Edit; New step picks a product instead.
  step?: RoutineStep;
  products?: readonly Product[];
};

function RoutineStepForm({ navigation, period, step, products }: RoutineStepFormProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const formRef = useRef<FormScrollViewHandle>(null);
  // A drag means the user chose the time, so picking a product no longer resets it.
  const timeChosen = useRef(false);
  // isSubmitting and isPending only change on the next render, so two taps in one frame would both send.
  const sending = useRef(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Both periods' steps, for the picker, the locks and the step's place; undefined while they load.
  const stepsQuery = useRoutineSteps();
  const steps = stepsQuery.data;
  const addSteps = useAddRoutineSteps();
  const updateStep = useUpdateRoutineStep();
  const removeStep = useRemoveRoutineStep();
  const moveStep = useMoveRoutineStep();

  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    clearErrors,
    trigger,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm<RoutineStepFormValues, unknown, RoutineStepInput>({
    resolver: zodResolver(routineStepFormSchema),
    defaultValues: step
      ? toRoutineStepFormValues(step)
      : {
          productId: '',
          periods: [period],
          lockedPeriods: [],
          weekdays: everyDay,
          durationSeconds: defaultDurationSeconds,
          waitMinutes: null,
        },
    shouldFocusError: false,
  });

  // Stays busy after a successful save too, so a tap during the closing animation can't save twice.
  const saving = isSubmitting || addSteps.isSuccess || updateStep.isSuccess;
  const removing = removeStep.isPending || removeStep.isSuccess;
  const moveDisabled = moveStep.isPending || removing || saving;
  const ritual = messages.ritualNames[period];
  // Numbered by place in the list, as Routines does; positions can have gaps.
  const ritualSteps = steps?.filter((item) => item.period === period) ?? [];
  const place = step ? ritualSteps.findIndex((item) => item.id === step.id) : -1;
  // Read once, like the form's values, so a saved wait can't change the tiles while the editor closes.
  const [waits] = useState(() => waitChoices(step?.waitMinutes ?? null));
  // A stored wait outside the offered ones adds a sixth tile; Android can shrink a text that fits.
  const waitsMayShrink = waits.length > waitOptions.length || width < smallestDesignWidth;
  const productId = useWatch({ control, name: 'productId' });
  const ticked = useWatch({ control, name: 'periods' });
  const lockedAtSave = useWatch({ control, name: 'lockedPeriods' });
  // Kept from the tap while saving, so the rituals just saved don't lock as the editor closes.
  const locked = step ? [] : saving ? lockedAtSave : productPeriods(steps ?? [], productId);
  const counted = countedPeriods(ticked, locked);
  const formErrors = messages.stepForm.errors;
  const ritualError = step
    ? undefined
    : (errors.periods?.message ??
      (productId && counted.length === 0 ? formErrors.ritualMissing : undefined));
  // The product, ritual and day controls can't take focus, so a failed save repeats their error by the button.
  const footerError =
    errors.root?.server?.message ??
    (isSubmitted
      ? (errors.productId?.message ?? ritualError ?? errors.weekdays?.message)
      : undefined);
  const addTitle =
    messages.stepForm.addTo[
      counted.length === 2 ? 'both' : counted.length === 1 ? counted[0] : 'none'
    ];

  // Reads the form's current days, so quick taps that land before a re-render all count.
  function setWeekdays(next: (current: number[]) => number[]) {
    setValue('weekdays', next(getValues('weekdays')), { shouldDirty: true });
    // Shows "Pick at least one day" as soon as the last day is turned off.
    trigger('weekdays');
  }

  // Reads the current ticks like the days; after a failed save the ritual message follows each tap.
  function toggleRitual(toggled: Period) {
    const current = getValues('periods');
    setValue(
      'periods',
      current.includes(toggled)
        ? current.filter((item) => item !== toggled)
        : [...current, toggled],
      { shouldDirty: true, shouldValidate: isSubmitted },
    );
  }

  function pickProduct(product: Product, onChange: (productId: string) => void) {
    onChange(product.id);
    // The new product's rituals decide what counts, and a ritual message was about the old one.
    setValue('lockedPeriods', productPeriods(steps ?? [], product.id));
    clearErrors('periods');
    if (!timeChosen.current) {
      setValue('durationSeconds', categoryDetails[product.category].defaultDurationSeconds);
    }
  }

  async function onSubmit(values: RoutineStepInput) {
    if (step) {
      let saved: RoutineStep | null;
      try {
        saved = await updateStep.mutateAsync({ id: step.id, input: values });
      } catch {
        setError('root.server', {
          message: formErrors.saveFailed,
        });
        return;
      }
      // Null means it was removed elsewhere, and the screen now says so instead of closing.
      if (saved && navigation.isFocused()) {
        navigation.goBack();
      }
      return;
    }

    try {
      await addSteps.mutateAsync(values);
    } catch (error) {
      const conflict = createStepConflict(error);
      // Another phone added it first, so the reloaded steps say which ritual has it now.
      const nowIn =
        conflict === 'duplicate'
          ? productPeriods((await stepsQuery.refetch()).data ?? [], values.productId)
          : [];
      // A list that failed to reload can't name the ritual, so that case gets the connection message.
      if (nowIn.length === 1 && values.periods.includes(nowIn[0])) {
        setValue('lockedPeriods', nowIn);
        setError('periods', { message: formErrors.nowIn[nowIn[0]] });
        return;
      }
      if (nowIn.length === 2 || conflict === 'productGone') {
        // The row drops out of the reloaded list, so the next tap asks for another product.
        setValue('productId', '');
        setValue('lockedPeriods', []);
        setError('productId', {
          message: conflict === 'productGone' ? formErrors.productGone : formErrors.nowInBoth,
        });
        formRef.current?.scrollToTop();
        return;
      }
      setError('root.server', {
        message: formErrors.addFailed,
      });
      return;
    }
    if (navigation.isFocused()) {
      navigation.goBack();
    }
  }

  // The product error sits at the top; the days error is already in view by the tiles and the button.
  function onInvalid(fieldErrors: FieldErrors<RoutineStepFormValues>) {
    if (fieldErrors.productId) {
      formRef.current?.scrollToTop();
    }
  }

  function submit() {
    if (saving || removing || sending.current) {
      return;
    }
    if (moveStep.isError) {
      moveStep.reset();
    }
    // The locks follow the latest steps, so a ritual that got the product meanwhile doesn't count.
    if (!step) {
      setValue('lockedPeriods', productPeriods(steps ?? [], getValues('productId')));
    }
    sending.current = true;
    handleSubmit(onSubmit, onInvalid)().finally(() => {
      sending.current = false;
    });
  }

  function move(direction: 'up' | 'down') {
    if (!step || moveDisabled) {
      return;
    }
    moveStep
      .mutateAsync({
        period,
        stepIds: moveStepIds(
          ritualSteps.map((item) => item.id),
          step.id,
          direction,
        ),
      })
      .catch(() => {
        // The inline error goes with this screen; the promise still settles, so a user who left still hears of it.
        if (!navigation.isFocused()) {
          Alert.alert(messages.routines.orderFailed, messages.common.checkConnection, [
            { text: messages.common.ok },
          ]);
        }
      });
  }

  function openRemove() {
    if (removeStep.isError) {
      removeStep.reset();
    }
    setSheetOpen(true);
  }

  function removeForGood() {
    if (!step || removing || sending.current) {
      return;
    }
    sending.current = true;
    let shownInSheet = false;
    removeStep
      .mutateAsync(step.id, {
        onSuccess: () => {
          setSheetOpen(false);
          if (navigation.isFocused()) {
            navigation.goBack();
          }
        },
        // Reopens the sheet with its error if it was closed while removing; otherwise the Alert says it.
        onError: () => {
          sending.current = false;
          if (navigation.isFocused()) {
            setSheetOpen(true);
            shownInSheet = true;
          }
        },
      })
      .catch(() => {
        if (!shownInSheet) {
          Alert.alert(messages.routines.removeFailed, messages.common.checkConnection, [
            { text: messages.common.ok },
          ]);
        }
      });
  }

  const title = step ? splitLastWord(step.product.name) : null;

  return (
    <Screen edges={['left', 'right']}>
      <FormHeader
        title={step ? messages.stepForm.editStep : messages.stepForm.newStep}
        onClose={() => navigation.goBack()}
      />

      <FormScrollView
        ref={formRef}
        topOffset={formHeaderBottom}
        contentContainerStyle={styles.content}
      >
        {step && title ? (
          <View style={styles.inset}>
            <Text style={[styles.kicker, { color: palette.textMuted, fontFamily: fonts.bodyBold }]}>
              {place >= 0 ? messages.stepForm.place(ritual, place + 1, ritualSteps.length) : ritual}
            </Text>
            <Text
              accessibilityRole="header"
              android_hyphenationFrequency={nameHyphenation(step.product.name)}
              style={[
                styles.title,
                styles.editTitle,
                { color: palette.text, fontFamily: fonts.display },
              ]}
            >
              {title.head}
              <Text style={{ color: palette.emphasis, fontFamily: fonts.displayItalic }}>
                {title.last}
              </Text>
            </Text>
          </View>
        ) : (
          <Text
            accessibilityRole="header"
            style={[styles.inset, styles.title, { color: palette.text, fontFamily: fonts.display }]}
          >
            <MarkedText markedStyle={{ color: palette.emphasis, fontFamily: fonts.displayItalic }}>
              {messages.stepForm.title}
            </MarkedText>
          </Text>
        )}

        {/* The tiles hide while the step is alone, or missing from the list as the editor closes. */}
        {step && place >= 0 && (ritualSteps.length > 1 || moveStep.isError) ? (
          <View style={styles.inset}>
            {ritualSteps.length > 1 ? (
              <View style={styles.moveRow}>
                <MoveButton
                  direction="up"
                  disabled={moveDisabled || place === 0}
                  onPress={() => move('up')}
                />
                <MoveButton
                  direction="down"
                  disabled={moveDisabled || place === ritualSteps.length - 1}
                  onPress={() => move('down')}
                />
              </View>
            ) : null}
            {moveStep.isError ? (
              <FieldError style={styles.moveError}>{formErrors.moveFailed}</FieldError>
            ) : null}
          </View>
        ) : null}

        {step ? null : (
          <View style={styles.inset}>
            <Text style={[styles.label, { color: palette.text, fontFamily: fonts.bodySemiBold }]}>
              {messages.stepForm.product}
            </Text>
            {errors.productId ? (
              <FieldError style={styles.productError}>{errors.productId.message}</FieldError>
            ) : null}
            <View style={styles.picker}>
              <Controller
                control={control}
                name="productId"
                render={({ field }) => (
                  <ProductPicker
                    products={pickableProducts(products ?? [], steps ?? [], field.value)}
                    value={field.value}
                    onChange={(product) => pickProduct(product, field.onChange)}
                    disabled={saving}
                  />
                )}
              />
            </View>
          </View>
        )}

        {step ? null : (
          <View style={styles.inset}>
            <RitualTiles
              ticked={ticked}
              locked={locked}
              onToggle={toggleRitual}
              error={ritualError}
              disabled={saving}
            />
          </View>
        )}

        <View style={styles.inset}>
          <Controller
            control={control}
            name="weekdays"
            render={({ field, fieldState }) => (
              <WeekdaySelector
                tint={daysTint(counted)}
                value={field.value}
                onToggleDay={(day) =>
                  setWeekdays((current) =>
                    current.includes(day)
                      ? current.filter((item) => item !== day)
                      : [...current, day],
                  )
                }
                onEveryDay={() => setWeekdays(() => everyDay)}
                error={fieldState.error?.message}
                disabled={saving}
              />
            )}
          />
        </View>

        <View style={styles.inset}>
          <Controller
            control={control}
            name="durationSeconds"
            render={({ field }) => (
              <View>
                <View style={styles.labelRow}>
                  <Text
                    style={[styles.label, { color: palette.text, fontFamily: fonts.bodySemiBold }]}
                  >
                    {messages.stepForm.time}
                  </Text>
                  <Text
                    style={[
                      styles.timeValue,
                      { color: palette.text, fontFamily: fonts.bodySemiBold },
                    ]}
                  >
                    {formatDuration(field.value, messages)}
                  </Text>
                </View>
                {/* TalkBack gets one stop per swipe and hears "45 sec", where the slider itself says a percent. */}
                <View
                  accessible
                  accessibilityRole="adjustable"
                  accessibilityLabel={messages.stepForm.time}
                  accessibilityValue={{ text: formatDuration(field.value, messages) }}
                  accessibilityState={{ disabled: saving }}
                  accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                  onAccessibilityAction={(event) => {
                    const step = event.nativeEvent.actionName === 'increment' ? 1 : -1;
                    const next = nearestDurationStop(field.value) + step;
                    if (saving || next < 0 || next >= durationStops.length) {
                      return;
                    }
                    timeChosen.current = true;
                    field.onChange(durationStops[next]);
                  }}
                >
                  {/* The slider ignores a value of 0, so its stops are numbered from 1. */}
                  <Slider
                    importantForAccessibility="no-hide-descendants"
                    style={styles.slider}
                    minimumValue={1}
                    maximumValue={durationStops.length}
                    step={1}
                    value={nearestDurationStop(field.value) + 1}
                    onValueChange={(stop) => {
                      timeChosen.current = true;
                      field.onChange(durationStops[Math.round(stop) - 1]);
                    }}
                    minimumTrackTintColor={palette.rose}
                    maximumTrackTintColor={palette.textMuted}
                    thumbTintColor={palette.primary}
                    disabled={saving}
                  />
                </View>
                <View style={styles.sliderEnds}>
                  <Text
                    style={[styles.sliderEnd, { color: palette.textMuted, fontFamily: fonts.body }]}
                  >
                    {formatDuration(durationStops[0], messages)}
                  </Text>
                  <Text
                    style={[styles.sliderEnd, { color: palette.textMuted, fontFamily: fonts.body }]}
                  >
                    {formatDuration(durationStops[durationStops.length - 1], messages)}
                  </Text>
                </View>
              </View>
            )}
          />
        </View>

        <View style={styles.inset}>
          <Text style={[styles.label, { color: palette.text, fontFamily: fonts.bodySemiBold }]}>
            {messages.stepForm.wait}
          </Text>
          <Controller
            control={control}
            name="waitMinutes"
            render={({ field }) => (
              <View style={styles.waitTiles}>
                {[null, ...waits].map((minutes) => {
                  const selected = field.value === minutes;
                  return (
                    <Pressable
                      key={minutes ?? 'none'}
                      accessibilityRole="button"
                      accessibilityLabel={
                        minutes === null
                          ? messages.stepForm.noWaitLabel
                          : messages.stepForm.waitLabel(minutes)
                      }
                      accessibilityState={{ selected, disabled: saving }}
                      disabled={saving}
                      hitSlop={tileSlop}
                      onPress={() => field.onChange(minutes)}
                      style={[
                        styles.waitTile,
                        { backgroundColor: selected ? palette.rose : palette.surface },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit={waitsMayShrink}
                        maxFontSizeMultiplier={fixedWidthMaxFontScale}
                        style={[
                          styles.waitLabel,
                          {
                            color: selected ? palette.onAccent : palette.text,
                            fontFamily: fonts.bodyBold,
                          },
                        ]}
                      >
                        {minutes === null
                          ? messages.stepForm.noWait
                          : messages.durations.minutes(minutes)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          />
        </View>

        {step ? (
          <View style={styles.inset}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={messages.stepForm.removeStep}
              accessibilityState={{ disabled: saving || moveStep.isPending }}
              disabled={saving || moveStep.isPending}
              onPress={openRemove}
              style={({ pressed }) => [
                styles.removeRow,
                { opacity: saving || moveStep.isPending ? 0.4 : pressed ? 0.6 : 1 },
              ]}
            >
              <Feather name="trash-2" size={18} color={palette.warning} />
              <Text
                style={[
                  styles.removeLabel,
                  { color: palette.warning, fontFamily: fonts.bodySemiBold },
                ]}
              >
                {messages.stepForm.removeStep}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </FormScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom + spacing.xs, MIN_BOTTOM_SPACE) },
        ]}
      >
        {footerError ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[styles.formError, { color: palette.warning, fontFamily: fonts.bodyMedium }]}
          >
            {footerError}
          </Text>
        ) : null}
        <AppButton
          pinned
          title={step ? messages.common.saveChanges : addTitle}
          loading={saving}
          disabled={removing}
          onPress={submit}
        />
      </View>

      {step && sheetOpen ? (
        <RemoveStepSheet
          productName={step.product.name}
          period={period}
          removing={removing}
          failed={removeStep.isError}
          onClose={() => setSheetOpen(false)}
          onRemove={removeForGood}
        />
      ) : null}
    </Screen>
  );
}

type MoveButtonProps = {
  direction: 'up' | 'down';
  disabled: boolean;
  onPress: () => void;
};

// The Take photo / Choose photo tile, with an arrow.
function MoveButton({ direction, disabled, onPress }: MoveButtonProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const { stepForm } = useMessages();
  const label = direction === 'up' ? stepForm.moveUp : stepForm.moveDown;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.moveButton,
        { backgroundColor: palette.surface, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      <Feather
        name={direction === 'up' ? 'arrow-up' : 'arrow-down'}
        size={16}
        color={palette.text}
      />
      <Text style={[styles.moveLabel, { color: palette.text, fontFamily: fonts.bodyBold }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 18,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.screen,
  },
  inset: {
    paddingHorizontal: spacing.screen,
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
    fontSize: fontSizes.formTitle,
    lineHeight: fontSizes.formTitle * 1.1,
    letterSpacing: letterSpacings.title,
  },
  editTitle: {
    marginTop: spacing.snug,
  },
  label: {
    fontSize: fontSizes.meta,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  productError: {
    marginTop: spacing.snug,
  },
  picker: {
    marginTop: spacing.xs,
  },
  moveRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  moveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.tile,
  },
  moveLabel: {
    flexShrink: 1,
    fontSize: fontSizes.secondary,
  },
  moveError: {
    marginTop: spacing.xs,
  },
  timeValue: {
    fontSize: fontSizes.secondary,
  },
  slider: {
    height: minTouchTarget,
    marginTop: spacing.xxs,
  },
  sliderEnds: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sliderEnd: {
    fontSize: fontSizes.kicker,
  },
  waitTiles: {
    flexDirection: 'row',
    gap: spacing.snug,
    marginTop: spacing.xs,
  },
  waitTile: {
    flex: 1,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.tile,
  },
  waitLabel: {
    fontSize: fontSizes.secondary,
  },
  removeRow: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  removeLabel: {
    fontSize: fontSizes.secondary,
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

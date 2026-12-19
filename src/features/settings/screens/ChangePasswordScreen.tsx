import Feather from '@expo/vector-icons/Feather';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState, type ComponentProps } from 'react';
import { Controller, useForm, type FieldErrors } from 'react-hook-form';
import { Alert, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { FormHeader, formHeaderBottom } from '@/components/FormHeader';
import { FormScrollView, type FormScrollViewHandle } from '@/components/FormScrollView';
import { MarkedText } from '@/components/MarkedText';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useAuth } from '@/features/auth/providers/AuthProvider';
import { getChangePasswordFeedback } from '@/features/auth/services/authService';
import { useChangePassword } from '@/features/settings/hooks/useChangePassword';
import {
  changePasswordSchema,
  type ChangePasswordValues,
} from '@/features/settings/schemas/changePasswordSchema';
import { useMessages } from '@/i18n/useMessages';
import type { RootStackParamList } from '@/navigation/types';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { descenderRoom, fontSizes, letterSpacings, minTouchTarget, spacing } from '@/theme/tokens';

type ChangePasswordScreenProps = NativeStackScreenProps<RootStackParamList, 'ChangePassword'>;

// The design leaves 28 under the button for the system bar; taller insets get a small gap instead.
const MIN_BOTTOM_SPACE = 28;

const fieldOrder = ['current', 'next', 'confirm'] as const;

export function ChangePasswordScreen({ navigation }: ChangePasswordScreenProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const formRef = useRef<FormScrollViewHandle>(null);
  const changePassword = useChangePassword();
  // isPending only changes on the next render, so two taps in one frame would both send.
  const sending = useRef(false);
  const {
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current: '', next: '', confirm: '' },
    shouldFocusError: false,
  });
  // Stays busy after a successful change too, so the fields stay locked while the screen closes.
  const saving = changePassword.isPending || changePassword.isSuccess;

  function revealFocusedField() {
    formRef.current?.revealFocusedField();
  }

  async function onSubmit({ current, next }: ChangePasswordValues) {
    const email = session?.user.email;
    if (!email) {
      setError('root.server', { message: messages.common.unknownError });
      return;
    }
    // The fields lock while saving, so typing can't go on in a password the change has already read.
    Keyboard.dismiss();
    try {
      await changePassword.mutateAsync({ email, current, next });
    } catch (error) {
      const { field, message } = getChangePasswordFeedback(error);
      setError(field === 'root' ? 'root.server' : field, { message });
      // The inline error goes with this screen, and a change that may have saved must still be heard of.
      if (!navigation.isFocused()) {
        Alert.alert(messages.changePassword.failed, message, [{ text: messages.common.ok }]);
      }
      return;
    }
    if (navigation.isFocused()) {
      navigation.goBack();
    }
    // Shown after any success, even off screen, because the password did change.
    Alert.alert(messages.changePassword.changed, messages.changePassword.changedText, [
      { text: messages.common.ok },
    ]);
  }

  // Android's Back hides the keyboard but leaves the field focused, and focusing it again would do nothing.
  function onInvalid(fieldErrors: FieldErrors<ChangePasswordValues>) {
    const first = fieldOrder.find((name) => fieldErrors[name]);
    Keyboard.dismiss();
    if (first) {
      setFocus(first);
    }
  }

  function submit() {
    if (saving || sending.current) {
      return;
    }
    sending.current = true;
    handleSubmit(onSubmit, onInvalid)().finally(() => {
      sending.current = false;
    });
  }

  return (
    <Screen edges={['left', 'right']}>
      <FormHeader
        title={messages.changePassword.header}
        backLabel={messages.settings.backToSettings}
        onClose={() => navigation.goBack()}
      />

      <FormScrollView
        ref={formRef}
        topOffset={formHeaderBottom}
        contentContainerStyle={styles.content}
      >
        <View>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: palette.text, fontFamily: fonts.display }]}
          >
            <MarkedText markedStyle={{ color: palette.emphasis, fontFamily: fonts.displayItalic }}>
              {messages.changePassword.title}
            </MarkedText>
          </Text>
          <Text style={[styles.subline, { color: palette.textMuted, fontFamily: fonts.body }]}>
            {messages.changePassword.subline}
          </Text>
        </View>

        {/* TalkBack ignores pointerEvents, so the fields also leave its view while saving. */}
        <View
          // Always a native view, so the lock turning on and off never re-parents the fields.
          collapsable={false}
          pointerEvents={saving ? 'none' : 'auto'}
          importantForAccessibility={saving ? 'no-hide-descendants' : 'auto'}
          style={styles.fields}
        >
          {/* After a failed Save, typing re-checks the fields that compare with this one. */}
          <Controller
            control={control}
            name="current"
            rules={{ deps: ['next'] }}
            render={({ field, fieldState }) => (
              <PasswordField
                ref={field.ref}
                label={messages.changePassword.current}
                showLabel={messages.changePassword.showCurrent}
                autoComplete="current-password"
                returnKeyType="next"
                submitBehavior="submit"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                onFocus={revealFocusedField}
                onSubmitEditing={() => setFocus('next')}
                error={fieldState.error?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="next"
            rules={{ deps: ['confirm'] }}
            render={({ field, fieldState }) => (
              <PasswordField
                ref={field.ref}
                label={messages.changePassword.next}
                showLabel={messages.changePassword.showNext}
                placeholder={messages.auth.newPasswordPlaceholder}
                autoComplete="new-password"
                returnKeyType="next"
                submitBehavior="submit"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                onFocus={revealFocusedField}
                onSubmitEditing={() => setFocus('confirm')}
                error={fieldState.error?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="confirm"
            render={({ field, fieldState }) => (
              <PasswordField
                ref={field.ref}
                label={messages.changePassword.confirm}
                showLabel={messages.changePassword.showConfirm}
                placeholder={messages.changePassword.confirmPlaceholder}
                autoComplete="new-password"
                returnKeyType="go"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                onFocus={revealFocusedField}
                onSubmitEditing={submit}
                error={fieldState.error?.message}
              />
            )}
          />
        </View>
      </FormScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom + spacing.xs, MIN_BOTTOM_SPACE) },
        ]}
      >
        {errors.root?.server?.message ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[styles.formError, { color: palette.warning, fontFamily: fonts.bodyMedium }]}
          >
            {errors.root.server.message}
          </Text>
        ) : null}
        <AppButton pinned title={messages.common.save} loading={saving} onPress={submit} />
      </View>
    </Screen>
  );
}

type PasswordFieldProps = Omit<
  ComponentProps<typeof TextField>,
  'secureTextEntry' | 'keyboardType' | 'trailing'
> & {
  showLabel: string;
};

// Auth's password field: hidden by default, with an eye that shows what was typed.
function PasswordField({ showLabel, ...fieldProps }: PasswordFieldProps) {
  const { palette } = useDewyTheme();
  const [shown, setShown] = useState(false);

  return (
    <TextField
      autoCapitalize="none"
      autoCorrect={false}
      secureTextEntry={!shown}
      keyboardType={shown ? 'visible-password' : 'default'}
      trailing={
        <Pressable
          accessibilityRole="togglebutton"
          accessibilityLabel={showLabel}
          accessibilityState={{ checked: shown }}
          onPress={() => setShown((current) => !current)}
          style={({ pressed }) => [styles.eyeButton, pressed && styles.pressed]}
        >
          <Feather name={shown ? 'eye-off' : 'eye'} size={20} color={palette.textMuted} />
        </Pressable>
      }
      {...fieldProps}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 18,
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.screen,
  },
  title: {
    overflow: 'visible',
    paddingBottom: descenderRoom,
    marginBottom: -descenderRoom,
    fontSize: fontSizes.formTitle,
    lineHeight: fontSizes.formTitle * 1.1,
    letterSpacing: letterSpacings.title,
  },
  subline: {
    marginTop: spacing.xs,
    fontSize: fontSizes.secondary,
    lineHeight: fontSizes.secondary * 1.45,
  },
  fields: {
    gap: spacing.sm,
  },
  eyeButton: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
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

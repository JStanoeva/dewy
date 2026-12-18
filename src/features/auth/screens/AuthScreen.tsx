import Feather from '@expo/vector-icons/Feather';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { FormScrollView, type FormScrollViewHandle } from '@/components/FormScrollView';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { TextField } from '@/components/TextField';
import { logInSchema, signUpSchema, type AuthFormValues } from '@/features/auth/schemas/authSchema';
import { getAuthErrorFeedback, signIn, signUp } from '@/features/auth/services/authService';
import { useMessages } from '@/i18n/useMessages';
import { fontSets, useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import {
  descenderRoom,
  fontSizes,
  letterSpacings,
  minTouchTarget,
  radii,
  spacing,
} from '@/theme/tokens';

type AuthMode = 'signup' | 'login';

export function AuthScreen() {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const { auth } = useMessages();
  const insets = useSafeAreaInsets();
  const formRef = useRef<FormScrollViewHandle>(null);
  // isSubmitting only changes on the next render, so two taps in one frame would both send.
  const submitting = useRef(false);
  const [mode, setMode] = useState<AuthMode>('signup');
  const [showPassword, setShowPassword] = useState(false);
  const isSignUp = mode === 'signup';

  function revealFocusedField() {
    formRef.current?.revealFocusedField();
  }

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormValues>({
    resolver: zodResolver(isSignUp ? signUpSchema : logInSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  function changeMode(nextMode: AuthMode) {
    if (isSubmitting) {
      return;
    }
    clearErrors();
    setMode(nextMode);
  }

  // On success the new session switches RootNavigator to the signed-in screens.
  async function onSubmit(values: AuthFormValues) {
    try {
      if (isSignUp) {
        await signUp(values);
      } else {
        await signIn(values);
      }
    } catch (error) {
      const { field, message } = getAuthErrorFeedback(error);
      setError(field === 'root' ? 'root.server' : field, { message });
    }
  }

  function submit() {
    if (isSubmitting || submitting.current) {
      return;
    }
    submitting.current = true;
    handleSubmit(onSubmit)().finally(() => {
      submitting.current = false;
    });
  }

  return (
    <Screen edges={['left', 'right']}>
      <FormScrollView
        ref={formRef}
        contentContainerStyle={[styles.scrollContent, { backgroundColor: palette.authHero }]}
      >
        <View style={styles.hero}>
          <View style={[styles.orbitLine, { borderColor: palette.orbitLine }]} />
          <View style={[styles.orbitDashed, { borderColor: palette.orbitDashed }]} />
          <View style={[styles.orbitCore, { backgroundColor: palette.orbitCore }]} />
          <View style={[styles.orbitDot, { backgroundColor: palette.moon }]} />
          <View
            style={[
              styles.orbitRing,
              { borderColor: palette.moon, backgroundColor: palette.authHero },
            ]}
          />
          <View style={styles.header}>
            {/* The wordmark is the logo, so it keeps Fraunces in every language. */}
            <Text
              style={[
                styles.wordmark,
                { color: palette.text, fontFamily: fontSets.en.displayItalic },
              ]}
            >
              Dewy
            </Text>
            <Text style={[styles.tagline, { color: palette.authTagline, fontFamily: fonts.body }]}>
              {auth.tagline}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: palette.background,
              paddingBottom: insets.bottom + spacing.screen,
            },
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[styles.heading, { color: palette.text, fontFamily: fonts.display }]}
          >
            {isSignUp ? auth.signUpTitle : auth.logInTitle}
          </Text>

          <SegmentedControl
            options={[
              { value: 'signup', label: auth.signUp },
              { value: 'login', label: auth.logIn },
            ]}
            value={mode}
            onChange={changeMode}
          />

          <View style={styles.fields}>
            {isSignUp ? (
              <Controller
                control={control}
                name="name"
                render={({ field, fieldState }) => (
                  <TextField
                    ref={field.ref}
                    label={auth.name}
                    placeholder={auth.namePlaceholder}
                    autoCapitalize="words"
                    autoComplete="given-name"
                    returnKeyType="next"
                    submitBehavior="submit"
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    onFocus={revealFocusedField}
                    onSubmitEditing={() => setFocus('email')}
                    error={fieldState.error?.message}
                  />
                )}
              />
            ) : null}

            <Controller
              control={control}
              name="email"
              render={({ field, fieldState }) => (
                <TextField
                  ref={field.ref}
                  label={auth.email}
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  keyboardType="email-address"
                  returnKeyType="next"
                  submitBehavior="submit"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  onFocus={revealFocusedField}
                  onSubmitEditing={() => setFocus('password')}
                  error={fieldState.error?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field, fieldState }) => (
                <TextField
                  ref={field.ref}
                  label={auth.password}
                  placeholder={isSignUp ? auth.newPasswordPlaceholder : auth.passwordPlaceholder}
                  autoCapitalize="none"
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  autoCorrect={false}
                  secureTextEntry={!showPassword}
                  keyboardType={showPassword ? 'visible-password' : 'default'}
                  returnKeyType="go"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  onFocus={revealFocusedField}
                  onSubmitEditing={submit}
                  error={fieldState.error?.message}
                  trailing={
                    <Pressable
                      accessibilityRole="togglebutton"
                      accessibilityLabel={auth.showPassword}
                      accessibilityState={{ checked: showPassword }}
                      onPress={() => setShowPassword((shown) => !shown)}
                      style={({ pressed }) => [styles.eyeButton, pressed && styles.pressed]}
                    >
                      <Feather
                        name={showPassword ? 'eye-off' : 'eye'}
                        size={20}
                        color={palette.textMuted}
                      />
                    </Pressable>
                  }
                />
              )}
            />
          </View>

          {errors.root?.server ? (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[styles.formError, { color: palette.warning, fontFamily: fonts.bodyMedium }]}
            >
              {errors.root.server.message}
            </Text>
          ) : null}

          <View style={styles.cta}>
            <AppButton
              title={isSignUp ? auth.createAccount : auth.logIn}
              loading={isSubmitting}
              onPress={submit}
            />
          </View>
        </View>
      </FormScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
  },
  hero: {
    height: 262,
  },
  orbitLine: {
    position: 'absolute',
    left: 110,
    top: 110,
    width: 300,
    height: 300,
    borderRadius: radii.pill,
    borderWidth: 1.5,
  },
  orbitDashed: {
    position: 'absolute',
    left: 60,
    top: 60,
    width: 400,
    height: 400,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  orbitCore: {
    position: 'absolute',
    left: 160,
    top: 160,
    width: 200,
    height: 200,
    borderRadius: radii.pill,
  },
  // Both moons are centred on the orbit line (radius 149.25 around 260, 260).
  orbitDot: {
    position: 'absolute',
    left: 116.7,
    top: 195.5,
    width: 12,
    height: 12,
    borderRadius: radii.pill,
  },
  orbitRing: {
    position: 'absolute',
    left: 169.9,
    top: 130.7,
    width: 12,
    height: 12,
    borderRadius: radii.pill,
    borderWidth: 2,
  },
  header: {
    position: 'absolute',
    top: 64,
    left: spacing.screen,
    gap: spacing.snug,
  },
  wordmark: {
    overflow: 'visible',
    paddingBottom: descenderRoom,
    marginBottom: -descenderRoom,
    fontSize: fontSizes.wordmark,
    lineHeight: fontSizes.wordmark,
    letterSpacing: letterSpacings.wordmark,
  },
  tagline: {
    maxWidth: 170,
    fontSize: fontSizes.body,
    lineHeight: fontSizes.body * 1.35,
  },
  sheet: {
    flexGrow: 1,
    gap: spacing.lg,
    paddingTop: spacing.screen,
    paddingHorizontal: spacing.screen,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
  },
  heading: {
    overflow: 'visible',
    paddingBottom: descenderRoom,
    marginBottom: -descenderRoom,
    fontSize: fontSizes.authTitle,
    lineHeight: fontSizes.authTitle * 1.15,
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
  formError: {
    fontSize: fontSizes.meta,
  },
  cta: {
    marginTop: spacing.xxs,
  },
});

import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { ErrorState } from '@/components/ErrorState';
import { FormHeader, formHeaderBottom } from '@/components/FormHeader';
import { FormScrollView, type FormScrollViewHandle } from '@/components/FormScrollView';
import { LoadingState } from '@/components/LoadingState';
import { MarkedText } from '@/components/MarkedText';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useAuth } from '@/features/auth/providers/AuthProvider';
import { useProfile } from '@/features/profile/hooks/useProfile';
import type { Profile } from '@/features/profile/types';
import { useUpdateDisplayName } from '@/features/settings/hooks/useUpdateDisplayName';
import { editNameSchema, type EditNameValues } from '@/features/settings/schemas/editNameSchema';
import { useMessages } from '@/i18n/useMessages';
import type { RootStackParamList } from '@/navigation/types';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { descenderRoom, fontSizes, letterSpacings, spacing } from '@/theme/tokens';

type EditNameScreenProps = NativeStackScreenProps<RootStackParamList, 'EditName'>;
type Navigation = EditNameScreenProps['navigation'];

// The design leaves 28 under the button for the system bar; taller insets get a small gap instead.
const MIN_BOTTOM_SPACE = 28;

// The form reads its starting value once, so it mounts only after the profile has loaded.
export function EditNameScreen({ navigation }: EditNameScreenProps) {
  const messages = useMessages();
  const profile = useProfile();

  if (profile.data) {
    return <EditNameForm profile={profile.data} navigation={navigation} />;
  }

  return (
    <Screen edges={['left', 'right']}>
      <FormHeader
        title={messages.editName.header}
        backLabel={messages.settings.backToSettings}
        onClose={() => navigation.goBack()}
      />
      <View style={styles.inset}>
        {profile.isError ? (
          <ErrorState
            message={messages.editName.loadFailed}
            onRetry={() => profile.refetch()}
            retrying={profile.isFetching}
          />
        ) : (
          <LoadingState />
        )}
      </View>
    </Screen>
  );
}

type EditNameFormProps = {
  profile: Profile;
  navigation: Navigation;
};

function EditNameForm({ profile, navigation }: EditNameFormProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const formRef = useRef<FormScrollViewHandle>(null);
  const updateDisplayName = useUpdateDisplayName();
  // isPending only changes on the next render, so two taps in one frame would both send.
  const sending = useRef(false);
  // Saving compares with the name the form opened with, so a rename from another phone is never written over untouched.
  const [startingName] = useState(profile.displayName);
  const {
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<EditNameValues>({
    resolver: zodResolver(editNameSchema),
    defaultValues: { name: startingName },
    shouldFocusError: false,
  });
  // Stays busy after a successful save too, so the field stays locked while the screen closes.
  const saving = updateDisplayName.isPending || updateDisplayName.isSuccess;

  function revealFocusedField() {
    formRef.current?.revealFocusedField();
  }

  // The schema trims the name, so spaces added around the same name don't count as a change.
  async function onSubmit({ name }: EditNameValues) {
    if (name === startingName) {
      navigation.goBack();
      return;
    }
    if (!session) {
      return;
    }
    // The field locks while saving, so typing can't go on in a name the save has already read.
    Keyboard.dismiss();
    try {
      await updateDisplayName.mutateAsync({ userId: session.user.id, name });
    } catch {
      setError('root.server', { message: messages.editName.saveFailed });
      return;
    }
    if (navigation.isFocused()) {
      navigation.goBack();
    }
  }

  // Android's Back hides the keyboard but leaves the field focused, and focusing it again would do nothing.
  function onInvalid() {
    Keyboard.dismiss();
    setFocus('name');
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
        title={messages.editName.header}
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
              {messages.editName.title}
            </MarkedText>
          </Text>
          <Text style={[styles.subline, { color: palette.textMuted, fontFamily: fonts.body }]}>
            {messages.editName.subline}
          </Text>
        </View>

        {/* TalkBack ignores pointerEvents, so the field also leaves its view while saving. */}
        <View
          // Always a native view, so the lock turning on and off never re-parents the field.
          collapsable={false}
          pointerEvents={saving ? 'none' : 'auto'}
          importantForAccessibility={saving ? 'no-hide-descendants' : 'auto'}
        >
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState }) => (
              <TextField
                ref={field.ref}
                label={messages.auth.name}
                autoCapitalize="words"
                autoComplete="given-name"
                returnKeyType="done"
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

const styles = StyleSheet.create({
  content: {
    gap: 18,
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.screen,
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
  subline: {
    marginTop: spacing.xs,
    fontSize: fontSizes.secondary,
    lineHeight: fontSizes.secondary * 1.45,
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

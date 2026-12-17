import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import type { TextFieldHandle } from '@/components/TextField';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, radii, spacing } from '@/theme/tokens';

type FormTextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<TextFieldHandle>;
};

// Android scrolls a prefilled value to its end; show its beginning until the field is first used.
const textStart = { start: 0 };

// The forms' external-label field: a sentence-case label above a 50-high box (taller when multiline).
export function FormTextField({
  label,
  error,
  style,
  ref,
  multiline,
  onFocus,
  onBlur,
  ...inputProps
}: FormTextFieldProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const inputRef = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  const [used, setUsed] = useState(false);

  // Focus from code (Next, the box edge) keeps the caret where it was, so move it past a prefilled value.
  function focusInput() {
    inputRef.current?.focus();
    if (!used) {
      const length = inputProps.value?.length ?? 0;
      inputRef.current?.setSelection(length, length);
    }
  }

  useImperativeHandle(ref, () => ({ focus: focusInput }));

  return (
    <View style={[styles.container, style]}>
      <Text style={[styles.label, { color: palette.text, fontFamily: fonts.bodySemiBold }]}>
        {label}
      </Text>
      <Pressable
        accessible={false}
        focusable={false}
        onPress={focusInput}
        style={[
          styles.box,
          multiline ? styles.boxMultiline : styles.boxSingleLine,
          {
            backgroundColor: palette.surface,
            borderColor: error ? palette.warning : palette.mauve,
            boxShadow: focused ? palette.focusRing : undefined,
          },
        ]}
      >
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          placeholderTextColor={palette.placeholder}
          selectionColor={palette.rose}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          selection={used ? undefined : textStart}
          style={[
            styles.input,
            multiline && styles.inputMultiline,
            { color: palette.text, fontFamily: fonts.bodyMedium },
          ]}
          onFocus={(event) => {
            setFocused(true);
            setUsed(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...inputProps}
        />
      </Pressable>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.error, { color: palette.warning, fontFamily: fonts.bodyMedium }]}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.snug,
  },
  label: {
    fontSize: fontSizes.meta,
  },
  box: {
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderRadius: radii.input,
  },
  boxSingleLine: {
    height: 50,
    justifyContent: 'center',
  },
  boxMultiline: {
    paddingVertical: spacing.lg,
  },
  input: {
    padding: 0,
    fontSize: fontSizes.body,
  },
  // Three lines tall, so a tap anywhere in the empty box lands on the input.
  inputMultiline: {
    minHeight: 66,
  },
  error: {
    fontSize: fontSizes.meta,
  },
});

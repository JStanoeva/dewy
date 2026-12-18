import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type ViewStyle,
} from 'react-native';

import type { TextFieldHandle } from '@/components/TextField';
import { useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fixedWidthMaxFontScale, fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';

type SizeFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  onBlur: () => void;
  onFocus: () => void;
  onSubmitEditing: () => void;
  invalid: boolean;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<TextFieldHandle>;
};

// The bottle size in ml: a compact box with an "ml" suffix, sized to sit beside How full.
export function SizeField({
  value,
  onChangeText,
  onBlur,
  onFocus,
  onSubmitEditing,
  invalid,
  style,
  ref,
}: SizeFieldProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const { productForm } = useMessages();
  const inputRef = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);

  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), []);

  return (
    <View style={[styles.container, style]}>
      <Text style={[styles.label, { color: palette.text, fontFamily: fonts.bodySemiBold }]}>
        {productForm.size}
      </Text>
      <Pressable
        accessible={false}
        focusable={false}
        onPress={() => inputRef.current?.focus()}
        style={[
          styles.box,
          {
            backgroundColor: palette.surface,
            borderColor: invalid ? palette.warning : palette.mauve,
            boxShadow: focused ? palette.focusRing : undefined,
          },
        ]}
      >
        <TextInput
          ref={inputRef}
          accessibilityLabel={productForm.sizeLabel}
          keyboardType="number-pad"
          returnKeyType="next"
          submitBehavior="submit"
          placeholder="50"
          placeholderTextColor={palette.placeholder}
          selectionColor={palette.rose}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => {
            setFocused(true);
            onFocus();
          }}
          onBlur={() => {
            setFocused(false);
            onBlur();
          }}
          onSubmitEditing={onSubmitEditing}
          maxFontSizeMultiplier={fixedWidthMaxFontScale}
          style={[styles.input, { color: palette.text, fontFamily: fonts.bodyMedium }]}
        />
        <Text
          maxFontSizeMultiplier={fixedWidthMaxFontScale}
          style={[styles.suffix, { color: palette.textMuted, fontFamily: fonts.bodySemiBold }]}
        >
          {productForm.ml}
        </Text>
      </Pressable>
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
    height: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.snug,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radii.tile,
  },
  input: {
    flex: 1,
    minWidth: 0,
    padding: 0,
    fontSize: fontSizes.secondary,
  },
  suffix: {
    fontSize: fontSizes.secondary,
  },
});

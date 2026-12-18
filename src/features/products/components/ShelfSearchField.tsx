import Feather from '@expo/vector-icons/Feather';
import { useRef } from 'react';
import { Pressable, StyleSheet, TextInput, type TextInputInstance } from 'react-native';

import { useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fixedWidthMaxFontScale, fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';

type ShelfSearchFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  onClose: () => void;
};

// The Shelf's search: drawn where the chip row was, focused on open, closed only by ×.
export function ShelfSearchField({ value, onChangeText, onClose }: ShelfSearchFieldProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const { shelf } = useMessages();
  const inputRef = useRef<TextInputInstance>(null);

  return (
    <Pressable
      accessible={false}
      focusable={false}
      onPress={() => inputRef.current?.focus()}
      style={[styles.field, { backgroundColor: palette.surface, boxShadow: palette.chipShadow }]}
    >
      <Feather name="search" size={20} color={palette.textMuted} />
      <TextInput
        ref={inputRef}
        autoFocus
        accessibilityLabel={shelf.search}
        placeholder={shelf.searchPlaceholder}
        placeholderTextColor={palette.placeholder}
        selectionColor={palette.rose}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        maxLength={60}
        value={value}
        onChangeText={onChangeText}
        maxFontSizeMultiplier={fixedWidthMaxFontScale}
        style={[styles.input, { color: palette.text, fontFamily: fonts.body }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={shelf.closeSearch}
        onPress={onClose}
        style={({ pressed }) => [styles.close, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Feather name="x" size={20} color={palette.text} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    height: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.xl,
    borderRadius: radii.pill,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: minTouchTarget,
    marginLeft: spacing.sm,
    padding: 0,
    fontSize: fontSizes.body,
  },
  close: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

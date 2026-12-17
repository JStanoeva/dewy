import { useQueryClient } from '@tanstack/react-query';
import { startTransition, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useAuth } from '@/features/auth/providers/AuthProvider';
import type { Profile } from '@/features/profile/types';
import { themeKey, useUpdateTheme } from '@/features/settings/hooks/useUpdateTheme';
import { useMessages } from '@/i18n/useMessages';
import type { Appearance } from '@/theme/appearance';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fixedWidthMaxFontScale, fontSizes, radii, spacing } from '@/theme/tokens';

const options: readonly { value: Appearance; label: string; note: string }[] = [
  { value: 'auto', label: 'Dewy', note: 'Morning colors from 5:00, evening colors from 17:00.' },
  { value: 'light', label: 'Light', note: 'Morning colors all day long.' },
  { value: 'dark', label: 'Dark', note: 'Evening colors all day long.' },
  { value: 'system', label: 'System', note: "Follows your phone's dark mode." },
];

const noteLineHeight = fontSizes.meta * 1.4;

// The Theme pill: a pick recolours at once and is saved on the phone, then on the account.
export function AppearanceCard() {
  const { palette, appearance, setAppearance } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const updateTheme = useUpdateTheme();
  const { fontScale } = useWindowDimensions();
  // The ref also stops a second tap during the recolour, before the pill redraws.
  const savingRef = useRef(false);
  // The tapped segment, shown until the colours catch up, so the pill moves first.
  const [picked, setPicked] = useState<Appearance | null>(null);
  // Cleared only once the colours have caught up, so a quick save never snaps the pill back.
  if (picked !== null && picked === appearance) {
    setPicked(null);
  }
  const shown = picked ?? appearance;
  const note = options.find((option) => option.value === shown)?.note;

  async function pick(next: Appearance) {
    // A save started before Settings was reopened still counts, so its revert can't undo this pick.
    const saving = savingRef.current || queryClient.isMutating({ mutationKey: themeKey }) > 0;
    if (!session || saving || next === shown) {
      return;
    }
    savingRef.current = true;
    const userId = session.user.id;
    const previous = appearance;
    setPicked(next);
    startTransition(() => setAppearance(next));
    try {
      await updateTheme.mutateAsync({ userId, theme: next });
    } catch {
      const cached = queryClient.getQueryData<Profile>(['profile']);
      // After a logout or an account switch, the next account's colours stay as they are.
      if (cached && cached.id !== userId) {
        return;
      }
      // The account's saved pick, which may have arrived from another phone during the save.
      const restored = cached?.theme ?? previous;
      setAppearance(restored);
      setPicked(restored);
      Alert.alert("Couldn't save your theme", 'Check your connection and try again.', [
        { text: messages.common.ok },
      ]);
    } finally {
      savingRef.current = false;
    }
  }

  return (
    <View
      style={[styles.card, { backgroundColor: palette.surface, boxShadow: palette.cardShadow }]}
    >
      <Text
        aria-hidden
        style={[styles.title, { color: palette.text, fontFamily: fonts.bodySemiBold }]}
      >
        Theme
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Theme"
        style={[styles.track, { backgroundColor: palette.background }]}
      >
        {options.map((option) => {
          const selected = option.value === shown;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: selected }}
              hitSlop={{ top: spacing.xxs, bottom: spacing.xxs }}
              onPress={() => pick(option.value)}
              style={[styles.segment, selected && { backgroundColor: palette.primary }]}
            >
              <Text
                maxFontSizeMultiplier={fixedWidthMaxFontScale}
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    color: selected ? palette.onPrimary : palette.textMuted,
                    fontFamily: fonts.bodySemiBold,
                  },
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {/* Two lines tall at any text size, so the cards below don't jump when a pick changes it. */}
      <Text
        style={[
          styles.note,
          {
            color: palette.textMuted,
            minHeight: 2 * noteLineHeight * fontScale,
            fontFamily: fonts.body,
          },
        ]}
      >
        {note}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
    borderRadius: radii.card,
  },
  title: {
    fontSize: fontSizes.body,
  },
  track: {
    flexDirection: 'row',
    gap: spacing.xxs,
    marginTop: spacing.sm,
    padding: spacing.xxs,
    borderRadius: radii.pill,
  },
  segment: {
    flex: 1,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  label: {
    fontSize: fontSizes.secondary,
  },
  note: {
    marginTop: spacing.sm,
    fontSize: fontSizes.meta,
    lineHeight: noteLineHeight,
  },
});

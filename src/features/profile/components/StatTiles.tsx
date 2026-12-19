import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ProductStatus } from '@/features/products/types';
import { useLanguage, useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { descenderRoom, fixedWidthMaxFontScale, fontSizes, radii, spacing } from '@/theme/tokens';

type StatTilesProps = {
  ownedCount: number;
  attentionCount: number;
  wishlistCount: number;
  onOpenShelf: (tab: ProductStatus, filter?: 'attention') => void;
};

export function StatTiles({
  ownedCount,
  attentionCount,
  wishlistCount,
  onOpenShelf,
}: StatTilesProps) {
  const messages = useMessages();

  return (
    <View style={styles.row}>
      <StatTile
        count={ownedCount}
        label={messages.profile.onShelf}
        hint={messages.profile.opensShelf}
        onPress={() => onOpenShelf('owned')}
      />
      <StatTile
        count={attentionCount}
        label={messages.profile.needAttention(attentionCount)}
        hint={attentionCount > 0 ? messages.profile.showsThem : messages.profile.opensShelf}
        highlight={attentionCount > 0}
        onPress={() => onOpenShelf('owned', attentionCount > 0 ? 'attention' : undefined)}
      />
      <StatTile
        count={wishlistCount}
        label={messages.profile.onWishlist}
        hint={messages.profile.opensWishlist}
        onPress={() => onOpenShelf('wishlist')}
      />
    </View>
  );
}

type StatTileProps = {
  count: number;
  label: string;
  hint: string;
  highlight?: boolean;
  onPress: () => void;
};

function StatTile({ count, label, hint, highlight = false, onPress }: StatTileProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const { language } = useLanguage();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${count} ${label}`}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        highlight
          ? { backgroundColor: palette.attentionTile }
          : { backgroundColor: palette.surface, boxShadow: palette.cardShadow },
        { opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Text style={[styles.count, { color: palette.text, fontFamily: fonts.display }]}>
        {count}
      </Text>
      {/* "внимание" would break in the middle of the word at a large text size. */}
      <Text
        maxFontSizeMultiplier={language === 'bg' ? fixedWidthMaxFontScale : undefined}
        style={[
          styles.label,
          highlight
            ? { color: palette.warning, fontFamily: fonts.bodySemiBold }
            : { color: palette.textMuted, fontFamily: fonts.body },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  tile: {
    flex: 1,
    gap: spacing.hairline,
    padding: spacing.md,
    borderRadius: radii.option,
  },
  count: {
    overflow: 'visible',
    paddingBottom: descenderRoom,
    marginBottom: -descenderRoom,
    fontSize: fontSizes.statCount,
    lineHeight: fontSizes.statCount * 1.1,
  },
  label: {
    fontSize: fontSizes.kicker,
  },
});

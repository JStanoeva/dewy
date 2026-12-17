import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Product } from '@/features/products/types';
import { getShelfLife } from '@/features/products/utils/shelfLife';
import { useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, letterSpacings, radii, spacing } from '@/theme/tokens';
import { formatLocalDate, toLocalDate, type LocalDate } from '@/utils/localDate';

type ShelfLifeBarProps = {
  progress: number;
  // Rose instead of mauve: an expiring shelf life, or the amount left.
  highlight: boolean;
  height: number;
};

// Decorative: the status text next to it says the same thing, so screen readers skip it.
export function ShelfLifeBar({ progress, highlight, height }: ShelfLifeBarProps) {
  const { palette } = useDewyTheme();

  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.track, { height, backgroundColor: palette.divider }]}
    >
      <View
        style={[
          styles.fill,
          {
            width: `${progress * 100}%`,
            backgroundColor: highlight ? palette.rose : palette.mauve,
          },
        ]}
      />
    </View>
  );
}

type ShelfLifeCardProps = {
  product: Product;
  today: LocalDate;
  onAddOpenedDate?: () => void;
  // The Amount left block, below the shelf life.
  children?: ReactNode;
};

const addDateSlop = { top: spacing.sm, bottom: spacing.xl, left: spacing.xl, right: spacing.xl };

export function ShelfLifeCard({ product, today, onAddOpenedDate, children }: ShelfLifeCardProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();
  const shelfLife = getShelfLife(product.openedOn, product.paoMonths, today);

  let label = 'Shelf life';
  let value = 'Unopened';
  let footer: string[] = [];
  if (product.status === 'wishlist') {
    label = 'Saved';
    value = formatLocalDate(toLocalDate(new Date(product.createdAt)), messages);
  } else if (shelfLife && product.openedOn) {
    value = shelfLife.label;
    footer = [
      `Opened ${formatLocalDate(product.openedOn, messages)}`,
      `Use within ${product.paoMonths} months`,
    ];
  } else if (product.paoMonths) {
    footer = [`Use within ${product.paoMonths} months of opening`];
  }

  return (
    <View
      style={[styles.card, { backgroundColor: palette.surface, boxShadow: palette.cardShadow }]}
    >
      {/* The link sits outside this TalkBack group, so it can be reached on its own. */}
      <View
        accessible
        accessibilityLabel={[`${label}, ${value}`, ...footer].join('. ')}
        style={styles.details}
      >
        <View style={styles.header}>
          <Text style={[styles.label, { color: palette.textMuted, fontFamily: fonts.bodyBold }]}>
            {label}
          </Text>
          <Text
            style={[
              styles.value,
              {
                color: shelfLife?.isExpiringSoon ? palette.warning : palette.text,
                fontFamily: fonts.display,
              },
            ]}
          >
            {value}
          </Text>
        </View>
        {shelfLife ? (
          <ShelfLifeBar
            progress={shelfLife.progress}
            highlight={shelfLife.isExpiringSoon}
            height={8}
          />
        ) : null}
        {footer.length > 0 ? (
          <View style={styles.footer}>
            {footer.map((line, index) => (
              <Text
                key={line}
                style={[
                  styles.footerText,
                  index > 0 && styles.footerTextEnd,
                  { color: palette.textMuted, fontFamily: fonts.body },
                ]}
              >
                {line}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
      {onAddOpenedDate ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Opens Edit product"
          hitSlop={addDateSlop}
          onPress={onAddOpenedDate}
          style={({ pressed }) => [styles.addDate, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[styles.addDateText, { color: palette.textMuted, fontFamily: fonts.body }]}>
            Opened it?{' '}
            <Text
              style={[styles.addDateLink, { color: palette.text, fontFamily: fonts.bodySemiBold }]}
            >
              Add the date
            </Text>
          </Text>
        </Pressable>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: radii.pill,
  },
  fill: {
    borderRadius: radii.pill,
  },
  card: {
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radii.detailCard,
  },
  details: {
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  label: {
    fontSize: fontSizes.meta,
    letterSpacing: letterSpacings.section,
    textTransform: 'uppercase',
  },
  value: {
    flexShrink: 1,
    overflow: 'visible',
    fontSize: fontSizes.subSection,
    textAlign: 'right',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  footerText: {
    flexShrink: 1,
    fontSize: fontSizes.kicker,
  },
  footerTextEnd: {
    textAlign: 'right',
  },
  // 18 tall plus the slop makes a 44 target that stays inside the gap above and the card's padding.
  addDate: {
    alignSelf: 'flex-start',
    minHeight: 18,
    justifyContent: 'center',
  },
  addDateText: {
    fontSize: fontSizes.meta,
    lineHeight: 18,
  },
  addDateLink: {
    textDecorationLine: 'underline',
  },
});

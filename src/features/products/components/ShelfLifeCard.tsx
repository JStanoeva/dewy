import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MarkedText } from '@/components/MarkedText';
import type { Product } from '@/features/products/types';
import { getShelfLife, shelfLifeLabel } from '@/features/products/utils/shelfLife';
import { useLanguage, useMessages } from '@/i18n/useMessages';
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
  // Its values are longer, so they drop under the label when the two don't fit side by side.
  const isBulgarian = useLanguage().language === 'bg';
  const shelfLife = getShelfLife(product.openedOn, product.paoMonths, today);

  let label = messages.shelfLife.title;
  let value = messages.shelfLife.unopened;
  let footer: string[] = [];
  if (product.status === 'wishlist') {
    label = messages.shelfLife.saved;
    value = formatLocalDate(toLocalDate(new Date(product.createdAt)), messages);
  } else if (shelfLife && product.openedOn && product.paoMonths) {
    value = shelfLifeLabel(shelfLife.daysLeft, messages);
    footer = [
      messages.shelfLife.openedOn(formatLocalDate(product.openedOn, messages)),
      messages.shelfLife.useWithinMonths(product.paoMonths),
    ];
  } else if (product.paoMonths) {
    footer = [messages.shelfLife.useWithinMonthsOfOpening(product.paoMonths)];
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
        <View style={[styles.header, { flexWrap: isBulgarian ? 'wrap' : 'nowrap' }]}>
          <Text style={[styles.label, { color: palette.textMuted, fontFamily: fonts.bodyBold }]}>
            {label}
          </Text>
          <Text
            style={[
              styles.value,
              {
                color: shelfLife?.isExpiringSoon ? palette.warning : palette.text,
                fontFamily: fonts.display,
                textAlign: isBulgarian ? 'left' : 'right',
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
          accessibilityHint={messages.shelfLife.opensEdit}
          hitSlop={addDateSlop}
          onPress={onAddOpenedDate}
          style={({ pressed }) => [styles.addDate, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[styles.addDateText, { color: palette.textMuted, fontFamily: fonts.body }]}>
            <MarkedText
              markedStyle={{
                ...styles.addDateLink,
                color: palette.text,
                fontFamily: fonts.bodySemiBold,
              }}
            >
              {messages.shelfLife.addDate}
            </MarkedText>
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
    columnGap: spacing.md,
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

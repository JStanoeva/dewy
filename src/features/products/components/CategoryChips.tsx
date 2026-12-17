import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutRectangle,
  type ScrollViewInstance,
} from 'react-native';

import { categories, categoryDetails, type Category } from '@/features/products/constants';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, minTouchTarget, radii, spacing } from '@/theme/tokens';

export type CategoryFilter = Category | 'all';

type ChipOption<T extends string> = { value: T; label: string };

export const categoryOptions: ChipOption<Category>[] = categories.map((category) => ({
  value: category,
  label: categoryDetails[category].label,
}));

export const categoryFilterOptions: ChipOption<CategoryFilter>[] = [
  { value: 'all', label: 'All' },
  ...categoryOptions,
];

// Room inside the scroll view for the chip shadow, which Android would otherwise clip.
const shadowTop = 8;
const shadowBottom = 16;
// The leading button's ring of background, which the chips slide under so their cut follows its circle.
const leadingRing = spacing.xs;
// The chips start under the leading button's centre, so at rest the first one sits a ring's width beside it.
const besideLeading = minTouchTarget / 2 + leadingRing;

type CategoryChipsProps<T extends string> = {
  options: readonly ChipOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  // The Shelf filter chips cast a shadow; the product form's Type chips are drawn flat.
  shadow?: boolean;
  // Scrolls the selected chip into view, also when Edit or label reading picks it.
  revealSelected?: boolean;
  // A round 44 button at the row's start, kept in place while the chips scroll under its edge.
  leading?: ReactNode;
};

export function CategoryChips<T extends string>({
  options,
  value,
  onChange,
  shadow = true,
  revealSelected = false,
  leading,
}: CategoryChipsProps<T>) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollX = useRef(0);
  const chipFrames = useRef(new Map<T, LayoutRectangle>());
  const [chipsLaidOut, setChipsLaidOut] = useState(false);
  const [viewWidth, setViewWidth] = useState(0);
  const leftInset = leading ? besideLeading : spacing.screen;

  useEffect(() => {
    const frame = value === undefined ? undefined : chipFrames.current.get(value);
    if (!revealSelected || !chipsLaidOut || !frame || viewWidth === 0) {
      return;
    }
    const left = frame.x - leftInset;
    const right = frame.x + frame.width + spacing.screen - viewWidth;
    if (left < scrollX.current) {
      scrollRef.current?.scrollTo({ x: left, animated: true });
    } else if (right > scrollX.current) {
      scrollRef.current?.scrollTo({ x: right, animated: true });
    }
  }, [revealSelected, value, chipsLaidOut, viewWidth, leftInset]);

  const chips = (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onLayout={(event) => setViewWidth(event.nativeEvent.layout.width)}
      onScroll={(event) => {
        scrollX.current = event.nativeEvent.contentOffset.x;
      }}
      scrollEventThrottle={16}
      style={[styles.scroll, leading ? styles.scrollBesideLeading : null]}
      contentContainerStyle={[styles.content, leading ? styles.contentBesideLeading : null]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onLayout={
              revealSelected
                ? (event) => {
                    chipFrames.current.set(option.value, event.nativeEvent.layout);
                    // Each chip reports on its own, so wait for all of them.
                    if (chipFrames.current.size === options.length) {
                      setChipsLaidOut(true);
                    }
                  }
                : undefined
            }
            onPress={() => onChange(option.value)}
            style={[
              styles.chip,
              {
                backgroundColor: selected ? palette.ink : palette.surface,
                boxShadow: shadow ? palette.chipShadow : undefined,
              },
            ]}
          >
            <Text
              style={[
                styles.label,
                {
                  color: selected ? palette.background : palette.text,
                  fontFamily: fonts.bodySemiBold,
                },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  if (!leading) {
    return chips;
  }
  return (
    <View style={styles.leadingRow}>
      {chips}
      <View style={[styles.leading, { backgroundColor: palette.background }]}>{leading}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  leadingRow: {
    flexDirection: 'row',
    paddingLeft: spacing.screen + minTouchTarget / 2,
  },
  // After the chips, so it draws over them; Android still reads it first, as it sits left of them.
  leading: {
    position: 'absolute',
    top: -leadingRing,
    left: spacing.screen - leadingRing,
    padding: leadingRing,
    borderRadius: radii.pill,
  },
  scroll: {
    flexGrow: 0,
    marginTop: -shadowTop,
    marginBottom: -shadowBottom,
  },
  // Longhands, since Yoga lets the scroll's own flexGrow 0 beat the flex shorthand.
  scrollBesideLeading: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  content: {
    gap: spacing.xs,
    paddingHorizontal: spacing.screen,
    paddingTop: shadowTop,
    paddingBottom: shadowBottom,
  },
  contentBesideLeading: {
    paddingLeft: besideLeading,
  },
  chip: {
    height: minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderRadius: radii.pill,
  },
  label: {
    fontSize: fontSizes.secondary,
  },
});

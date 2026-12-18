import type { Ref } from 'react';
import { Pressable, StyleSheet, Text, type ViewInstance } from 'react-native';

import { bannerStyles, TipInfoIcon } from '@/features/today/components/TodayTipBanner';
import { useMessages } from '@/i18n/useMessages';
import { useDewyFonts } from '@/theme/fonts';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { fontSizes, minTouchTarget } from '@/theme/tokens';

type TodayTipsFoldedProps = {
  count: number;
  onShow: () => void;
  ref?: Ref<ViewInstance>;
};

// The folded banners: one row in the banner style that shows them again.
export function TodayTipsFolded({ count, onShow, ref }: TodayTipsFoldedProps) {
  const { palette } = useDewyTheme();
  const fonts = useDewyFonts();
  const messages = useMessages();

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={messages.today.showTipsLabel(count)}
      accessibilityState={{ expanded: false }}
      onPress={onShow}
      style={({ pressed }) => [
        bannerStyles.banner,
        styles.row,
        { backgroundColor: palette.bannerBg, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <TipInfoIcon />
      <Text style={[bannerStyles.text, { color: palette.bannerText, fontFamily: fonts.body }]}>
        {messages.today.tipCount(count)}
      </Text>
      <Text style={[styles.show, { color: palette.bannerText, fontFamily: fonts.bodySemiBold }]}>
        {messages.today.showTips}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget,
  },
  // The inline-link look; Morning's emphasis on the peach banner would be too faint.
  show: {
    fontSize: fontSizes.meta,
    textDecorationLine: 'underline',
  },
});

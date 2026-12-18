import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useMessages } from '@/i18n/useMessages';
import { useDewyTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export function LoadingState() {
  const { palette } = useDewyTheme();
  const messages = useMessages();

  return (
    <View style={styles.container}>
      <ActivityIndicator
        accessibilityLabel={messages.common.loading}
        color={palette.primary}
        size="large"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.screen,
  },
});

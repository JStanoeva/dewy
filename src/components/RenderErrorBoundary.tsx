import * as SplashScreen from 'expo-splash-screen';
import { Component, useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorState } from '@/components/ErrorState';
import { Screen } from '@/components/Screen';
import { useMessages } from '@/i18n/useMessages';
import { spacing } from '@/theme/tokens';

type RenderErrorBoundaryProps = {
  children: ReactNode;
};

type RenderErrorBoundaryState = {
  failed: boolean;
};

// Catches an error thrown while drawing, so the app shows Try again instead of closing.
export class RenderErrorBoundary extends Component<
  RenderErrorBoundaryProps,
  RenderErrorBoundaryState
> {
  state: RenderErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): RenderErrorBoundaryState {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return <RenderErrorScreen onRetry={() => this.setState({ failed: false })} />;
    }
    return this.props.children;
  }
}

function RenderErrorScreen({ onRetry }: { onRetry: () => void }) {
  const messages = useMessages();

  // The error can come before the first screen has hidden the splash.
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <Screen>
      <View style={styles.content}>
        <ErrorState message={messages.common.screenFailed} onRetry={onRetry} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.screen,
  },
});

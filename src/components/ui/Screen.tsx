import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRefreshControl } from './use-refresh-control';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

interface Props {
  children: ReactNode;
  /** Wrap content in a ScrollView (default true). */
  scroll?: boolean;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.surface },
    keyboard: { flex: 1 },
    content: { padding: t.space.lg, gap: t.space.lg },
    fill: { flex: 1, padding: t.space.lg, gap: t.space.lg },
  });

export function Screen({ children, scroll = true }: Props) {
  const styles = useStyles(makeStyles);
  const refreshControl = useRefreshControl();
  return (
    <SafeAreaView style={styles.safe}>
      {scroll ? (
        // Edge-to-edge Android does not resize the window for the keyboard, so lift the content.
        <KeyboardAvoidingView style={styles.keyboard} behavior="padding">
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            refreshControl={refreshControl}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View style={styles.fill}>{children}</View>
      )}
    </SafeAreaView>
  );
}

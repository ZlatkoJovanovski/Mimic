import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
    content: { padding: t.space.lg, gap: t.space.lg },
    fill: { flex: 1, padding: t.space.lg, gap: t.space.lg },
  });

export function Screen({ children, scroll = true }: Props) {
  const styles = useStyles(makeStyles);
  return (
    <SafeAreaView style={styles.safe}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
      ) : (
        <View style={styles.fill}>{children}</View>
      )}
    </SafeAreaView>
  );
}

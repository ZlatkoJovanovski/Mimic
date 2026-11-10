import { StyleSheet, View, type ViewProps } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surfaceAlt,
      borderRadius: t.radius.md,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: t.space.lg,
      gap: t.space.sm,
    },
  });

export function Card({ style, ...rest }: ViewProps) {
  const styles = useStyles(makeStyles);
  return <View {...rest} style={[styles.card, style]} />;
}

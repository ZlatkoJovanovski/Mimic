import { StyleSheet, View, type ViewProps } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surfaceAlt,
      borderRadius: t.radius.lg,
      // Light: soft shadow lifts the card. Dark: shadows vanish, so a faint outline instead.
      borderWidth: t.scheme === 'dark' ? 1 : 0,
      borderColor: t.colors.border,
      padding: t.space.lg,
      gap: t.space.sm,
      ...t.elevation.card,
    },
  });

export function Card({ style, ...rest }: ViewProps) {
  const styles = useStyles(makeStyles);
  return <View {...rest} style={[styles.card, style]} />;
}

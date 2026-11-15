import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

interface Props {
  label: string;
  value: string;
  onPress?: () => void;
  /** Spoken name; defaults to "<label> <value>". */
  accessibilityLabel?: string;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    pill: {
      minWidth: 84,
      flexGrow: 1,
      minHeight: t.minTouch + 16,
      paddingHorizontal: t.space.md,
      paddingVertical: t.space.sm,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      borderRadius: t.radius.lg,
      borderWidth: t.scheme === 'dark' ? 1 : 0,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
      ...t.elevation.card,
    },
    pressed: { opacity: 0.8 },
  });

/** A number with a label. Tapping it opens the breakdown of where the number comes from. */
export function StatPill({ label, value, onPress, accessibilityLabel }: Props) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `${label} ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
    >
      <Text variant="title">{value}</Text>
      <Text variant="label" tone="muted">
        {label}
      </Text>
    </Pressable>
  );
}

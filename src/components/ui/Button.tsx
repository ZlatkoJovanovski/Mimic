import { Pressable, StyleSheet } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'danger';

interface Props {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  accessibilityLabel?: string;
  /** A stable id for end-to-end tests. */
  testID?: string;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    base: {
      minHeight: t.minTouch + 4,
      paddingHorizontal: t.space.xl,
      borderRadius: t.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
    },
    primary: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
    secondary: { backgroundColor: t.colors.surfaceAlt, borderColor: t.colors.border },
    danger: { backgroundColor: t.colors.danger, borderColor: t.colors.danger },
    disabled: { opacity: 0.45 },
    pressed: { opacity: 0.8 },
  });

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  accessibilityLabel,
  testID,
}: Props) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text variant="label" tone={variant === 'secondary' ? 'default' : 'onPrimary'}>
        {label}
      </Text>
    </Pressable>
  );
}

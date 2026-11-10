import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

interface Props {
  icon: SymbolViewProps['name'];
  /** Required: icon-only buttons must be labelled for screen readers. */
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  size?: number;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    base: {
      width: t.minTouch,
      height: t.minTouch,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: t.radius.pill,
    },
    disabled: { opacity: 0.45 },
    pressed: { backgroundColor: t.colors.surfaceAlt },
  });

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  disabled = false,
  size = 24,
}: Props) {
  const styles = useStyles(makeStyles);
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={t.hitSlop}
      style={({ pressed }) => [styles.base, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <SymbolView name={icon} size={size} tintColor={t.colors.text} />
    </Pressable>
  );
}

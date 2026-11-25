import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

interface Props {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** Checkbox semantics for multi-select prompts; radio otherwise. */
  multi?: boolean;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      minHeight: t.minTouch,
      padding: t.space.md,
      borderRadius: t.radius.lg,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
      ...t.elevation.card,
    },
    selected: {
      borderColor: t.colors.primary,
      backgroundColor: t.colors.surfaceAlt,
      borderWidth: 2,
    },
    disabled: { opacity: 0.45 },
    body: { flex: 1, gap: 2 },
  });

/** A selectable card used for races, classes, subclasses and choice options. */
export function OptionCard({
  title,
  subtitle,
  selected,
  onPress,
  disabled = false,
  multi = false,
}: Props) {
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityState={{ checked: selected, disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.card, selected && styles.selected, disabled && styles.disabled]}
    >
      <View style={styles.body}>
        <Text>{title}</Text>
        {subtitle ? (
          <Text variant="label" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {selected ? (
        <SymbolView
          name={{ ios: 'checkmark.circle.fill', android: 'check_circle' }}
          size={24}
          tintColor={theme.colors.primary}
        />
      ) : null}
    </Pressable>
  );
}

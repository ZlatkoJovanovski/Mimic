import { Pressable, StyleSheet } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { Text } from './Text';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    chip: {
      minHeight: t.minTouch,
      paddingHorizontal: t.space.lg,
      justifyContent: 'center',
      borderRadius: t.radius.pill,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
    },
    selected: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  });

export function Chip({ label, selected = false, onPress, accessibilityLabel, testID }: Props) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.selected]}
    >
      <Text variant="label" tone={selected ? 'onPrimary' : 'default'}>
        {label}
      </Text>
    </Pressable>
  );
}

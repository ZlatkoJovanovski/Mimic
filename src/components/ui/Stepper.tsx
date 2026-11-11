import { StyleSheet, View, type AccessibilityActionEvent } from 'react-native';

import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { IconButton } from './IconButton';
import { Text } from './Text';

interface Props {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    value: { minWidth: 40, textAlign: 'center' },
  });

export function Stepper({ value, onChange, min = 0, max = 99, step = 1, label }: Props) {
  const styles = useStyles(makeStyles);
  const t = useT();
  const set = (v: number) => onChange(clamp(v, min, max));

  const onAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment') set(value + step);
    if (e.nativeEvent.actionName === 'decrement') set(value - step);
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAction}
      style={styles.row}
    >
      <IconButton
        icon={{ ios: 'minus', android: 'remove' }}
        accessibilityLabel={t('common.decrease', { label })}
        disabled={value <= min}
        onPress={() => set(value - step)}
      />
      <Text variant="title" style={styles.value}>
        {value}
      </Text>
      <IconButton
        icon={{ ios: 'plus', android: 'add' }}
        accessibilityLabel={t('common.increase', { label })}
        disabled={value >= max}
        onPress={() => set(value + step)}
      />
    </View>
  );
}

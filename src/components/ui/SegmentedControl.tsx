import { ScrollView, StyleSheet } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { Chip } from './Chip';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Gives each option the id `<prefix>-<value>` for end-to-end tests. */
  testIDPrefix?: string;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: { gap: t.space.sm, paddingHorizontal: t.space.lg },
  });

/** Horizontally scrollable single-select control. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  testIDPrefix,
}: Props<T>) {
  const styles = useStyles(makeStyles);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      contentContainerStyle={styles.row}
    >
      {options.map((o) => (
        <Chip
          key={o.value}
          label={o.label}
          testID={testIDPrefix ? `${testIDPrefix}-${o.value}` : undefined}
          selected={o.value === value}
          onPress={() => onChange(o.value)}
        />
      ))}
    </ScrollView>
  );
}

import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

export interface FilterOption<T> {
  value: T;
  label: string;
}

interface Props<T> {
  label: string;
  options: FilterOption<T>[];
  selected: T | null;
  onSelect: (value: T) => void;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.xs },
    label: { paddingHorizontal: t.space.lg },
    row: { gap: t.space.sm, paddingHorizontal: t.space.lg },
  });

/** A labelled, horizontally scrolling row of single-select chips (tap again to clear). */
export function FilterRow<T extends string | number>({
  label,
  options,
  selected,
  onSelect,
}: Props<T>) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      <Text variant="label" tone="muted" style={styles.label}>
        {label}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {options.map((o) => (
          <Chip
            key={String(o.value)}
            label={o.label}
            selected={selected === o.value}
            onPress={() => onSelect(o.value)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

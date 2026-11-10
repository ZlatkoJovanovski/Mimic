import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

export interface Fact {
  label: string;
  value: string;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.xs },
    row: { flexDirection: 'row', gap: t.space.sm },
    label: { width: 112 },
    value: { flex: 1 },
  });

/** Label/value pairs; empty values are skipped. */
export function Facts({ facts }: { facts: Fact[] }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      {facts
        .filter((f) => f.value.trim() !== '')
        .map((f) => (
          <View key={f.label} style={styles.row}>
            <Text variant="label" tone="muted" style={styles.label}>
              {f.label}
            </Text>
            <Text variant="label" style={styles.value}>
              {f.value}
            </Text>
          </View>
        ))}
    </View>
  );
}

/** Small pill, e.g. "Concentration". */
export function Badge({ label }: { label: string }) {
  const styles = useStyles((t: Theme) =>
    StyleSheet.create({
      badge: {
        alignSelf: 'flex-start',
        paddingHorizontal: t.space.md,
        paddingVertical: 2,
        borderRadius: t.radius.pill,
        backgroundColor: t.colors.concentration,
      },
    }),
  );
  return (
    <View style={styles.badge}>
      <Text variant="label" tone="onPrimary">
        {label}
      </Text>
    </View>
  );
}

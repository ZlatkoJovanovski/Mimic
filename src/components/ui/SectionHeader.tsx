import { StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { Text } from './Text';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space.md, marginTop: t.space.sm },
    label: { textTransform: 'uppercase', letterSpacing: 1.2 },
    rule: { flex: 1, height: 2, borderRadius: 1, backgroundColor: t.colors.border },
  });

/** A section title: small capitals in the accent colour with a rule running to the edge. */
export function SectionHeader({ children }: { children: string }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.row}>
      <Text variant="label" tone="primary" accessibilityRole="header" style={styles.label}>
        {children}
      </Text>
      <View
        style={styles.rule}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    </View>
  );
}

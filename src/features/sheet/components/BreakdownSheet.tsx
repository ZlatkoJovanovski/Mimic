import { StyleSheet, View } from 'react-native';

import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { formatModifier } from '@/features/compendium/format';
import { useT } from '@/i18n';
import type { Derived } from '@/rules/types';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

export interface BreakdownTarget {
  title: string;
  value: Derived;
  /** Show +3 / -1 style numbers (checks and saves) instead of plain numbers (scores, AC, HP). */
  signed?: boolean;
  unit?: string;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.sm },
    row: { flexDirection: 'row', justifyContent: 'space-between', gap: t.space.md },
    total: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingTop: t.space.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.colors.border,
    },
  });

/** Shows exactly where a number on the sheet comes from. */
export function BreakdownSheet({
  target,
  onClose,
}: {
  target: BreakdownTarget | null;
  onClose: () => void;
}) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const fmt = (n: number) => (target?.signed ? formatModifier(n) : String(n));
  const unit = target?.unit ? ` ${target.unit}` : '';
  return (
    <Sheet visible={target !== null} title={target?.title ?? ''} onClose={onClose}>
      <View style={styles.wrap}>
        {target?.value.breakdown.map((b, i) => (
          <View key={`${b.label}-${i}`} style={styles.row}>
            <Text variant="label" style={{ flex: 1 }}>
              {b.label}
            </Text>
            <Text variant="label">
              {b.value > 0 && i > 0 && !target.signed ? `+${b.value}` : fmt(b.value)}
              {unit}
            </Text>
          </View>
        ))}
        <View
          style={styles.total}
          accessible
          accessibilityLabel={`${t('sheet.total')} ${target ? fmt(target.value.value) : ''}`}
        >
          <Text variant="label">{t('sheet.total')}</Text>
          <Text variant="label">
            {target ? fmt(target.value.value) : ''}
            {unit}
          </Text>
        </View>
      </View>
    </Sheet>
  );
}

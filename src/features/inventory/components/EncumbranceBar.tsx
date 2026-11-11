import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { EncumbranceResult } from '@/rules/encumbrance';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    track: {
      height: 10,
      borderRadius: 5,
      backgroundColor: t.colors.surfaceAlt,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    fill: { height: '100%', backgroundColor: t.colors.primary },
    over: { backgroundColor: t.colors.danger },
  });

export function EncumbranceBar({ load }: { load: EncumbranceResult & { carried: number } }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const pct = Math.min(100, Math.round((load.carried / Math.max(1, load.capacity)) * 100));
  const status = t(`inventory.status.${load.status}`);
  return (
    <View
      accessible
      accessibilityLabel={t('inventory.carryingLabel', {
        carried: load.carried,
        capacity: load.capacity,
        status,
      })}
      style={{ gap: 6 }}
    >
      <Text variant="label">
        {t('inventory.carrying', { carried: load.carried, capacity: load.capacity })}
      </Text>
      <View style={styles.track}>
        <View style={[styles.fill, load.status !== 'none' && styles.over, { width: `${pct}%` }]} />
      </View>
      {load.status !== 'none' ? (
        <Text variant="label" tone="danger">
          {status}
          {load.speedPenalty > 0
            ? ` · ${t('inventory.speedPenalty', { feet: load.speedPenalty })}`
            : ''}
          {load.disadvantage ? ` · ${t('inventory.disadvantage')}` : ''}
        </Text>
      ) : null}
    </View>
  );
}

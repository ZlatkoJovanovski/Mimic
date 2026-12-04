import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { RollRecord } from '@/db/user/repos/rolls';
import type { RollResult } from '@/rules/dice/types';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { summarize } from '../format';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      paddingVertical: t.space.md,
    },
    total: {
      minWidth: 48,
      height: 48,
      borderRadius: t.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.colors.surface,
    },
    body: { flex: 1, gap: 2 },
  });

export function HistoryList({ rolls }: { rolls: RollRecord[] }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  if (rolls.length === 0) return <Text tone="muted">{t('dice.noHistory')}</Text>;
  return (
    <View style={{ gap: 8 }}>
      {rolls.map((r) => (
        <Card
          key={r.id}
          style={styles.row}
          accessible
          accessibilityLabel={`${r.total} ${r.label || r.expression}`}
        >
          <View style={styles.total}>
            <Text variant="title">{r.total}</Text>
          </View>
          <View style={styles.body}>
            <Text numberOfLines={1}>{r.label || r.expression}</Text>
            <Text variant="label" tone="muted" numberOfLines={2}>
              {summarize(r.result as RollResult)}
            </Text>
          </View>
        </Card>
      ))}
    </View>
  );
}

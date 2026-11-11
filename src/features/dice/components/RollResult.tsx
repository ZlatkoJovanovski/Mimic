import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { RollResult as Result } from '@/rules/dice/types';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { critState, formatDice, summarize } from '../format';

const makeStyles = (t: Theme) =>
  StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.md } });

export function RollResult({ result, label }: { result: Result; label?: string }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const crit = critState(result);
  return (
    <Card>
      <View
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${label ? label + ': ' : ''}${summarize(result)}`}
      >
        {label ? (
          <Text variant="label" tone="muted">
            {label}
          </Text>
        ) : null}
        <View style={styles.row}>
          <Text variant="display">{result.total}</Text>
          <Text variant="label" tone="muted">
            {result.expression}
          </Text>
        </View>
        {crit ? (
          <Text variant="label" tone={crit === 'crit' ? 'primary' : 'danger'}>
            {t(crit === 'crit' ? 'dice.crit' : 'dice.fumble')}
          </Text>
        ) : null}
        {result.terms.map((term, i) =>
          term.kind === 'dice' ? (
            <Text key={i} variant="mono" tone="muted">
              {term.notation}: {formatDice(term)}
            </Text>
          ) : null,
        )}
      </View>
    </Card>
  );
}

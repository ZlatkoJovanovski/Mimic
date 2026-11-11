import { View } from 'react-native';

import { ListItem } from '@/components/ui/ListItem';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { RollRecord } from '@/db/user/repos/rolls';
import type { RollResult } from '@/rules/dice/types';

import { summarize } from '../format';

export function HistoryList({ rolls }: { rolls: RollRecord[] }) {
  const t = useT();
  if (rolls.length === 0) return <Text tone="muted">{t('dice.noHistory')}</Text>;
  return (
    <View>
      {rolls.map((r) => (
        <ListItem
          key={r.id}
          title={`${r.total}  ${r.label || r.expression}`}
          subtitle={summarize(r.result as RollResult)}
        />
      ))}
    </View>
  );
}

import { View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { ResourceState } from '@/rules/resources';

interface Props {
  resources: ResourceState[];
  onChange: (resource: ResourceState, current: number) => void;
}

/** Uses left of rage, ki, sorcery points and the like, with the rest that brings them back. */
export function ResourceTracker({ resources, onChange }: Props) {
  const t = useT();
  if (resources.length === 0) return null;
  return (
    <View style={{ gap: 8 }}>
      {resources.map((r) => (
        <Card key={r.key}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text>{r.name}</Text>
            <Text variant="label" tone="muted">
              {t(r.resetOn === 'short' ? 'rest.resetsShort' : 'rest.resetsLong')}
            </Text>
          </View>
          <Stepper
            label={t('rest.resourceLabel', { name: r.name, current: r.current, max: r.max })}
            value={r.current}
            min={0}
            max={r.max}
            onChange={(v) => onChange(r, v)}
          />
          <Text variant="label" tone="muted">
            {t('rest.ofMax', { current: r.current, max: r.max })}
          </Text>
        </Card>
      ))}
    </View>
  );
}

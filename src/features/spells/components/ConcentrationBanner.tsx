import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';

interface Props {
  spellName: string;
  /** Set after damage while concentrating: the Constitution save DC. */
  saveDC: number | null;
  onRollSave: () => void;
  onEnd: () => void;
}

export function ConcentrationBanner({ spellName, saveDC, onRollSave, onEnd }: Props) {
  const t = useT();
  return (
    <Card>
      <View accessibilityLiveRegion="polite" style={{ gap: 8 }}>
        <Text variant="label" tone="primary">
          {t('spells.concentratingOn', { name: spellName })}
        </Text>
        {saveDC !== null ? <Text>{t('spells.concentrationSave', { dc: saveDC })}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {saveDC !== null ? <Button label={t('spells.rollSave')} onPress={onRollSave} /> : null}
          <Button label={t('spells.endConcentration')} variant="secondary" onPress={onEnd} />
        </View>
      </View>
    </Card>
  );
}

import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { haptic } from '@/lib/haptics';

interface Props {
  status: 'setup' | 'active' | 'ended';
  round: number;
  currentName: string | null;
  canStart: boolean;
  onStart: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onEnd: () => void;
}

export function TurnBar({
  status,
  round,
  currentName,
  canStart,
  onStart,
  onPrevious,
  onNext,
  onEnd,
}: Props) {
  const t = useT();
  return (
    <Card>
      <View accessibilityLiveRegion="polite" style={{ gap: 2 }}>
        <Text variant="title">
          {status === 'setup'
            ? t('encounter.setup')
            : status === 'ended'
              ? t('encounter.ended', { count: round })
              : t('encounter.round', { round })}
        </Text>
        {status === 'active' && currentName ? (
          <Text>{t('encounter.turnOf', { name: currentName })}</Text>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {status === 'setup' ? (
          <Button label={t('encounter.start')} disabled={!canStart} onPress={onStart} />
        ) : null}
        {status === 'active' ? (
          <>
            <Button
              label={t('encounter.previous')}
              variant="secondary"
              onPress={() => {
                haptic.impact();
                onPrevious();
              }}
            />
            <Button
              label={t('encounter.next')}
              onPress={() => {
                haptic.impact();
                onNext();
              }}
            />
            <Button label={t('encounter.end')} variant="secondary" onPress={onEnd} />
          </>
        ) : null}
      </View>
    </Card>
  );
}

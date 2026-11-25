import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { useHomebrewList } from '@/features/homebrew/hooks/use-homebrew';
import { useCharacterSheet } from '@/features/sheet/hooks/use-character-sheet';
import { useGrantedFeatureActions } from '@/features/sheet/hooks/use-granted-features';
import { useT } from '@/i18n';

/** Choose which of your own homebrew features this character has. */
export default function HomebrewFeatures() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useCharacterSheet(id);
  const list = useHomebrewList({ kind: 'feature' });
  const grant = useGrantedFeatureActions(id);
  const has = new Set((data?.homebrewFeatures ?? []).map((f) => f.id));
  const features = list.data ?? [];

  return (
    <>
      <Stack.Screen options={{ title: t('homebrewFeatures.title') }} />
      <Screen>
        <Text tone="muted">{t('homebrewFeatures.intro')}</Text>
        {features.length === 0 ? (
          <EmptyState
            title={t('homebrewFeatures.emptyTitle')}
            message={t('homebrewFeatures.emptyMessage')}
          />
        ) : (
          <View style={{ gap: 12 }}>
            {features.map((f) => {
              const given = has.has(f.id);
              return (
                <Card key={f.id}>
                  <Text variant="title">{f.name}</Text>
                  {f.kind === 'feature' && f.data.desc ? (
                    <Text tone="muted" numberOfLines={3}>
                      {f.data.desc}
                    </Text>
                  ) : null}
                  <Button
                    label={given ? t('homebrewFeatures.remove') : t('homebrewFeatures.give')}
                    accessibilityLabel={t(
                      given ? 'homebrewFeatures.removeFor' : 'homebrewFeatures.giveFor',
                      { name: f.name },
                    )}
                    variant={given ? 'secondary' : 'primary'}
                    onPress={() => grant.mutate({ homebrewId: f.id, granted: !given })}
                  />
                </Card>
              );
            })}
          </View>
        )}
      </Screen>
    </>
  );
}

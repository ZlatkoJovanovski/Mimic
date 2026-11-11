import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import {
  useCreateEncounter,
  useDeleteEncounter,
  useEncounters,
} from '@/features/combat/hooks/use-encounters';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useT } from '@/i18n';

export default function CombatScreen() {
  const t = useT();
  const router = useRouter();
  const encounters = useEncounters();
  const create = useCreateEncounter();
  const remove = useDeleteEncounter();
  const [name, setName] = useState('');

  const open = (id: string) => router.push(`/combat/${id}` as Href);
  const createAndOpen = () =>
    create.mutate(name, {
      onSuccess: (id) => {
        setName('');
        open(id);
      },
    });

  return (
    <Screen>
      <LabeledInput
        testID="encounter-name"
        label={t('encounter.newName')}
        placeholder={t('encounter.newPlaceholder')}
        value={name}
        onChangeText={setName}
      />
      {create.error ? <Text tone="danger">{create.error.message}</Text> : null}
      <Button
        label={t('encounter.create')}
        disabled={name.trim() === '' || create.isPending}
        onPress={createAndOpen}
      />

      {(encounters.data ?? []).length === 0 ? (
        <EmptyState
          icon={{ ios: 'shield.lefthalf.filled', android: 'swords' }}
          title={t('encounter.emptyTitle')}
          message={t('encounter.emptyMessage')}
        />
      ) : (
        <View style={{ gap: 8 }}>
          {(encounters.data ?? []).map((e) => (
            <Card key={e.id}>
              <Text variant="title" accessibilityRole="header">
                {e.name}
              </Text>
              <Text variant="label" tone="muted">
                {t(`encounter.status.${e.status}`)}
                {e.status === 'active' ? ` · ${t('encounter.round', { round: e.round })}` : ''}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <Button
                  label={t('encounter.open')}
                  accessibilityLabel={t('encounter.openNamed', { name: e.name })}
                  onPress={() => open(e.id)}
                />
                <Button
                  label={t('encounter.delete')}
                  accessibilityLabel={t('encounter.deleteNamed', { name: e.name })}
                  variant="secondary"
                  onPress={() => remove.mutate(e.id)}
                />
              </View>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}

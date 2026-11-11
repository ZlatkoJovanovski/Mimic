import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { ScreenSkeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { CombatantRow } from '@/features/combat/components/CombatantRow';
import { CombatantSheet } from '@/features/combat/components/CombatantSheet';
import { TurnBar } from '@/features/combat/components/TurnBar';
import { useEncounter, useEncounterActions } from '@/features/combat/hooks/use-encounters';
import { useConditions } from '@/features/compendium/hooks/use-srd';
import { useT } from '@/i18n';

export default function EncounterScreen() {
  const t = useT();
  const router = useRouter();
  const { encounterId } = useLocalSearchParams<{ encounterId: string }>();
  const { data, isPending } = useEncounter(encounterId);
  const actions = useEncounterActions(encounterId);
  const conditions = useConditions();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (isPending) return <ScreenSkeleton />;
  if (!data) {
    return (
      <Screen>
        <EmptyState title={t('encounter.notFound')} message="" />
      </Screen>
    );
  }

  const { encounter, combatants } = data;
  const current = encounter.status === 'active' ? combatants[encounter.turnIndex] : undefined;
  const selected = combatants.find((c) => c.id === selectedId);
  const error =
    actions.start.error ?? actions.turn.error ?? actions.update.error ?? actions.hp.error ?? null;

  return (
    <>
      <Stack.Screen options={{ title: encounter.name }} />
      <Screen>
        <TurnBar
          status={encounter.status}
          round={encounter.round}
          currentName={current?.name ?? null}
          canStart={combatants.length > 0}
          onStart={() => actions.start.mutate()}
          onPrevious={() => actions.turn.mutate('previous')}
          onNext={() => actions.turn.mutate('next')}
          onEnd={() => actions.end.mutate()}
        />
        {error ? <Text tone="danger">{error.message}</Text> : null}

        {encounter.status !== 'ended' ? (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button
              label={t('encounter.addCombatants')}
              onPress={() => router.push(`/combat/${encounterId}/add` as Href)}
            />
            <Button
              label={t('encounter.rollMissing')}
              variant="secondary"
              onPress={() => actions.rollInitiative.mutate({ all: false, targets: combatants })}
            />
            <Button
              label={t('encounter.rollAll')}
              variant="secondary"
              onPress={() => actions.rollInitiative.mutate({ all: true, targets: combatants })}
            />
          </View>
        ) : null}

        {combatants.length === 0 ? (
          <Text tone="muted">{t('encounter.noCombatants')}</Text>
        ) : (
          <View style={{ gap: 8 }}>
            {combatants.map((c) => (
              <CombatantRow
                key={c.id}
                combatant={c}
                current={c.id === current?.id}
                onPress={() => setSelectedId(c.id)}
              />
            ))}
          </View>
        )}

        {selected ? (
          <CombatantSheet
            key={selected.id}
            combatant={selected}
            conditions={(conditions.data ?? []).map((c) => ({ index: c.index, name: c.name }))}
            onClose={() => setSelectedId(null)}
            onHp={(change) => actions.hp.mutate({ id: selected.id, change })}
            onInitiative={(initiative) =>
              actions.update.mutate({ id: selected.id, patch: { initiative } })
            }
            onConditions={(refs) =>
              actions.update.mutate({ id: selected.id, patch: { conditions: refs } })
            }
            onRemove={() => {
              actions.remove.mutate(selected.id);
              setSelectedId(null);
            }}
          />
        ) : null}
      </Screen>
    </>
  );
}

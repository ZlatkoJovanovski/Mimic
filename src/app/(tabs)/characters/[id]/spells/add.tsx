import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { useSpells } from '@/features/compendium/hooks/use-srd';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useCharacterSheet } from '@/features/sheet/hooks/use-character-sheet';
import { useSpellActions, useSpellcasting } from '@/features/spells/hooks/use-spellcasting';
import { useT } from '@/i18n';

export default function AddSpell() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isPending } = useCharacterSheet(id);
  const casting = useSpellcasting(data);
  const actions = useSpellActions(id);
  const [classIndex, setClassIndex] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const caster = casting?.casters.find((c) => c.classIndex === classIndex) ?? casting?.casters[0];
  const spells = useSpells({
    classIndex: caster?.classIndex,
    maxLevel: caster?.maxSpellLevel ?? 0,
    query: query.trim() || undefined,
  });

  if (isPending) return <Screen>{null}</Screen>;
  if (!casting || casting.casters.length === 0) {
    return (
      <Screen>
        <EmptyState title={t('spells.noCaster')} message="" />
      </Screen>
    );
  }
  const have = new Set(casting.spells.map((s) => `${s.classRef}|${s.spellRef}`));

  return (
    <>
      <Stack.Screen options={{ title: t('spells.addTitle') }} />
      <Screen>
        {casting.casters.length > 1 ? (
          <SegmentedControl
            options={casting.casters.map((c) => ({ value: c.classIndex, label: c.name }))}
            value={caster!.classIndex}
            onChange={setClassIndex}
          />
        ) : null}
        <LabeledInput label={t('spells.search')} value={query} onChangeText={setQuery} />
        <View style={{ gap: 8 }}>
          {(spells.data ?? []).map((s) => {
            const added = have.has(`srd:${caster!.classIndex}|srd:${s.index}`);
            return (
              <View
                key={s.index}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text>{s.name}</Text>
                  <Text variant="label" tone="muted">
                    {s.level === 0 ? t('spells.cantrip') : t('spells.levelN', { level: s.level })}
                    {s.school ? ` · ${s.school}` : ''}
                  </Text>
                </View>
                <Button
                  label={added ? t('spells.added') : t('spells.addShort')}
                  accessibilityLabel={t('spells.addSpell', { name: s.name })}
                  variant="secondary"
                  disabled={added}
                  onPress={() =>
                    actions.add.mutate({
                      spellRef: `srd:${s.index}`,
                      classRef: `srd:${caster!.classIndex}`,
                      prepared: caster!.style === 'known' || s.level === 0,
                    })
                  }
                />
              </View>
            );
          })}
        </View>
      </Screen>
    </>
  );
}

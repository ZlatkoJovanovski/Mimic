import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { ScreenSkeleton } from '@/components/ui/Skeleton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { ExplainedRow } from '@/features/compendium/components/ExplainedRow';
import { excerpt, spellBrief } from '@/features/compendium/format';
import { useSpells } from '@/features/compendium/hooks/use-srd';
import { useHomebrewList } from '@/features/homebrew/hooks/use-homebrew';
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

  const homebrew = useHomebrewList({ kind: 'spell', query: query.trim() || undefined });

  if (isPending) return <ScreenSkeleton />;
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
          {(homebrew.data ?? []).flatMap((h) => {
            if (h.kind !== 'spell') return [];
            const learnable =
              h.data.level <= (caster?.maxSpellLevel ?? 0) &&
              (h.data.classIndexes.length === 0 ||
                h.data.classIndexes.includes(caster!.classIndex));
            if (!learnable) return [];
            const added = have.has(`srd:${caster!.classIndex}|hb:${h.id}`);
            return [
              <View
                key={h.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text>{h.name}</Text>
                  <Text variant="label" tone="muted">
                    {h.data.level === 0
                      ? t('spells.cantrip')
                      : t('spells.levelN', { level: h.data.level })}
                    {' · '}
                    {t('homebrew.badge')}
                  </Text>
                </View>
                <Button
                  label={added ? t('spells.added') : t('spells.addShort')}
                  accessibilityLabel={t('spells.addSpell', { name: h.name })}
                  variant="secondary"
                  disabled={added}
                  onPress={() =>
                    actions.add.mutate({
                      spellRef: `hb:${h.id}`,
                      classRef: `srd:${caster!.classIndex}`,
                      prepared: caster!.style === 'known' || h.data.level === 0,
                    })
                  }
                />
              </View>,
            ];
          })}
          {(spells.data ?? []).map((s) => {
            const added = have.has(`srd:${caster!.classIndex}|srd:${s.index}`);
            const brief = spellBrief(s);
            return (
              <ExplainedRow
                key={s.index}
                title={s.name}
                kind={`${s.level === 0 ? t('spells.cantrip') : t('spells.levelN', { level: s.level })}${
                  s.school ? ` · ${s.school}` : ''
                }`}
                highlights={brief.effect}
                facts={brief.casting}
                summary={excerpt(s.desc, 180)}
                details={[s.desc, s.higherLevel ? `**At higher levels.** ${s.higherLevel}` : '']
                  .filter(Boolean)
                  .join('\n\n')}
                actionLabel={added ? t('spells.added') : t('spells.addShort')}
                actionAccessibilityLabel={t('spells.addSpell', { name: s.name })}
                actionDisabled={added}
                onAction={() =>
                  actions.add.mutate({
                    spellRef: `srd:${s.index}`,
                    classRef: `srd:${caster!.classIndex}`,
                    prepared: caster!.style === 'known' || s.level === 0,
                  })
                }
              />
            );
          })}
        </View>
      </Screen>
    </>
  );
}

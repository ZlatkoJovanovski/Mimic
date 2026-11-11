import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import type { Monster } from '@/db/srd/repos/monsters';
import type { NewCombatant } from '@/db/user/repos/encounters';
import { useCharacterCards } from '@/features/characters/hooks/use-character-cards';
import {
  useEncounter,
  useEncounterActions,
  useMonsterSearch,
} from '@/features/combat/hooks/use-encounters';
import { monsterHitPoints, type HpMode } from '@/features/combat/monster-hp';
import { cryptoRng } from '@/features/dice/crypto-rng';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useT } from '@/i18n';
import { numberedNames } from '@/rules/combat';

type Mode = 'party' | 'monsters' | 'custom';

const dexMod = (m: Monster) => Math.floor(((m.stats?.dex ?? 10) - 10) / 2);
const digits = (v: string) => v.replace(/[^0-9]/g, '');

export default function AddCombatants() {
  const t = useT();
  const { encounterId } = useLocalSearchParams<{ encounterId: string }>();
  const encounter = useEncounter(encounterId);
  const actions = useEncounterActions(encounterId);
  const cards = useCharacterCards();
  const [mode, setMode] = useState<Mode>('party');
  const [query, setQuery] = useState('');
  const monsters = useMonsterSearch(query);
  const [count, setCount] = useState(1);
  const [hpMode, setHpMode] = useState<HpMode>('average');
  const [message, setMessage] = useState<string | null>(null);
  const [custom, setCustom] = useState({ name: '', hp: '', ac: '10', bonus: '0' });

  const existing = encounter.data?.combatants ?? [];
  const added = (name: string) => setMessage(t('encounter.added', { name }));
  const partyIds = new Set(
    existing.flatMap((c) => (c.kind === 'character' && c.ref ? [c.ref] : [])),
  );

  const addMonsters = (m: Monster) => {
    const names = numberedNames(
      m.name,
      count,
      existing.map((c) => c.name),
    );
    actions.add.mutate(
      names.map((name): NewCombatant => ({
        kind: 'monster',
        ref: `srd:${m.index}`,
        name,
        initBonus: dexMod(m),
        hpMax: monsterHitPoints(m, hpMode, cryptoRng),
        ac: m.ac ?? 10,
      })),
      { onSuccess: () => added(count > 1 ? `${count} × ${m.name}` : m.name) },
    );
  };

  const addCustom = () => {
    const hp = Number(custom.hp);
    actions.add.mutate(
      [
        {
          kind: 'custom',
          name: custom.name,
          hpMax: hp > 0 ? hp : 1,
          ac: Number(custom.ac) || 10,
          initBonus: Number(custom.bonus) || 0,
        },
      ],
      {
        onSuccess: () => {
          added(custom.name);
          setCustom({ name: '', hp: '', ac: '10', bonus: '0' });
        },
      },
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: t('encounter.addCombatants') }} />
      <Screen>
        <SegmentedControl<Mode>
          options={[
            { value: 'party', label: t('encounter.modeParty') },
            { value: 'monsters', label: t('encounter.modeMonsters') },
            { value: 'custom', label: t('encounter.modeCustom') },
          ]}
          value={mode}
          onChange={setMode}
        />
        {message ? (
          <Text variant="label" tone="primary" accessibilityLiveRegion="polite">
            {message}
          </Text>
        ) : null}
        {actions.add.error ? <Text tone="danger">{actions.add.error.message}</Text> : null}

        {mode === 'party' ? (
          <View style={{ gap: 8 }}>
            {(cards.data ?? []).length === 0 ? (
              <Text tone="muted">{t('encounter.noCharacters')}</Text>
            ) : null}
            {(cards.data ?? []).map((c) => (
              <View
                key={c.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text>{c.name}</Text>
                  <Text variant="label" tone="muted">
                    {c.subtitle} · {t('encounter.ac', { ac: c.armorClass })}
                  </Text>
                </View>
                <Button
                  label={partyIds.has(c.id) ? t('encounter.inEncounter') : t('encounter.addShort')}
                  accessibilityLabel={t('encounter.addNamed', { name: c.name })}
                  variant="secondary"
                  disabled={partyIds.has(c.id)}
                  onPress={() =>
                    actions.add.mutate(
                      [
                        {
                          kind: 'character',
                          ref: c.id,
                          name: c.name,
                          initBonus: c.initiative,
                          hpCurrent: c.hpCurrent,
                          hpMax: c.hpMax,
                          hpTemp: c.hpTemp,
                          ac: c.armorClass,
                        },
                      ],
                      { onSuccess: () => added(c.name) },
                    )
                  }
                />
              </View>
            ))}
          </View>
        ) : null}

        {mode === 'monsters' ? (
          <View style={{ gap: 12 }}>
            <LabeledInput
              label={t('encounter.searchMonsters')}
              value={query}
              onChangeText={setQuery}
            />
            <SegmentedControl<HpMode>
              options={[
                { value: 'average', label: t('encounter.hpAverage') },
                { value: 'roll', label: t('encounter.hpRoll') },
              ]}
              value={hpMode}
              onChange={setHpMode}
            />
            <Stepper
              label={t('encounter.count')}
              value={count}
              min={1}
              max={20}
              onChange={setCount}
            />
            {(monsters.data ?? []).map((m) => (
              <Card key={m.index}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text>{m.name}</Text>
                    <Text variant="label" tone="muted">
                      {t('encounter.monsterLine', {
                        cr: m.cr,
                        ac: m.ac ?? 10,
                        hp: m.hp ?? 1,
                      })}
                    </Text>
                  </View>
                  <Button
                    label={t('encounter.addShort')}
                    accessibilityLabel={t('encounter.addNamed', { name: m.name })}
                    variant="secondary"
                    onPress={() => addMonsters(m)}
                  />
                </View>
              </Card>
            ))}
          </View>
        ) : null}

        {mode === 'custom' ? (
          <View style={{ gap: 12 }}>
            <LabeledInput
              label={t('encounter.customName')}
              value={custom.name}
              onChangeText={(name) => setCustom({ ...custom, name })}
            />
            <LabeledInput
              label={t('encounter.customHp')}
              value={custom.hp}
              onChangeText={(v) => setCustom({ ...custom, hp: digits(v) })}
            />
            <LabeledInput
              label={t('encounter.customAc')}
              value={custom.ac}
              onChangeText={(v) => setCustom({ ...custom, ac: digits(v) })}
            />
            <LabeledInput
              label={t('encounter.customBonus')}
              value={custom.bonus}
              onChangeText={(v) => setCustom({ ...custom, bonus: v.replace(/[^0-9-]/g, '') })}
            />
            <Button
              label={t('encounter.addCustom')}
              disabled={custom.name.trim() === ''}
              onPress={addCustom}
            />
          </View>
        ) : null}
      </Screen>
    </>
  );
}

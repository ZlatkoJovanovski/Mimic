import { SectionHeader } from '@/components/ui/SectionHeader';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useCharacterSheet } from '@/features/sheet/hooks/use-character-sheet';
import { useModifierActions } from '@/features/sheet/hooks/use-modifier-actions';
import {
  DICE_TARGETS,
  OP_LABELS,
  TARGET_GROUPS,
  groupOf,
  modifierFormSchema,
  type ModifierForm,
} from '@/features/sheet/modifier-form';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';

const describe = (m: { target: string; op: string; value: number; dice?: string | null }) => {
  const target = groupOf(m.target)?.targets.find((t) => t.value === m.target)?.label ?? m.target;
  if (m.dice) return `${refLabel(target)} · +${m.dice}`;
  const value = m.op === 'add' && m.value > 0 ? `+${m.value}` : String(m.value);
  return `${refLabel(target)} · ${OP_LABELS[m.op as ModifierForm['op']] ?? m.op} ${value}`;
};

/** Manual bonuses and penalties (a ring, a curse, a house rule). They feed straight into the sheet. */
export default function Modifiers() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useCharacterSheet(id);
  const actions = useModifierActions(id);

  const [form, setForm] = useState<ModifierForm>({ target: 'ac', op: 'add', value: 1, label: '' });
  const group = groupOf(form.target);
  const [asDice, setAsDice] = useState(false);
  const [dice, setDice] = useState('1d4');
  const canDice = DICE_TARGETS.includes(form.target) && form.op === 'add';
  const useDice = asDice && canDice;
  const valid = modifierFormSchema.safeParse(useDice ? { ...form, value: 0, dice } : form);

  const add = () =>
    valid.success &&
    actions.add.mutate(valid.data, { onSuccess: () => setForm((f) => ({ ...f, label: '' })) });

  const rows = data?.aggregate.modifiers ?? [];
  return (
    <>
      <Stack.Screen options={{ title: t('modifiers.title') }} />
      <Screen>
        <Text tone="muted">{t('modifiers.intro')}</Text>

        {rows.length === 0 ? (
          <EmptyState title={t('modifiers.emptyTitle')} message={t('modifiers.emptyMessage')} />
        ) : (
          <View style={{ gap: 8 }}>
            {rows.map((m) => (
              <Card key={m.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text>{m.sourceLabel}</Text>
                    <Text variant="label" tone="muted">
                      {describe(m)}
                    </Text>
                  </View>
                  <Chip
                    label={m.active ? t('modifiers.on') : t('modifiers.off')}
                    selected={m.active === 1}
                    onPress={() => actions.toggle.mutate({ id: m.id, active: m.active !== 1 })}
                  />
                  <IconButton
                    icon={{ ios: 'trash', android: 'delete' }}
                    accessibilityLabel={t('modifiers.delete', { name: m.sourceLabel })}
                    onPress={() => actions.remove.mutate(m.id)}
                  />
                </View>
              </Card>
            ))}
          </View>
        )}

        <SectionHeader>{t('modifiers.add')}</SectionHeader>
        <View style={{ gap: 12 }}>
          <Text variant="label" tone="muted">
            {t('modifiers.changes')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {TARGET_GROUPS.map((g) => (
              <Chip
                key={g.id}
                label={g.label}
                selected={group?.id === g.id}
                onPress={() => setForm((f) => ({ ...f, target: g.targets[0]!.value }))}
              />
            ))}
          </View>
          {group && group.targets.length > 1 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {group.targets.map((tg) => (
                <Chip
                  key={tg.value}
                  label={refLabel(tg.label)}
                  selected={form.target === tg.value}
                  onPress={() => setForm((f) => ({ ...f, target: tg.value }))}
                />
              ))}
            </View>
          ) : null}

          <SegmentedControl<ModifierForm['op']>
            options={(Object.keys(OP_LABELS) as ModifierForm['op'][]).map((op) => ({
              value: op,
              label: OP_LABELS[op],
            }))}
            value={form.op}
            onChange={(op) => setForm((f) => ({ ...f, op }))}
          />
          {canDice ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Chip
                label={t('modifiers.flat')}
                selected={!asDice}
                onPress={() => setAsDice(false)}
              />
              <Chip label={t('modifiers.dice')} selected={asDice} onPress={() => setAsDice(true)} />
            </View>
          ) : null}
          {useDice ? (
            <LabeledInput
              label={t('modifiers.diceLabel')}
              placeholder="1d4"
              autoCapitalize="none"
              value={dice}
              onChangeText={setDice}
            />
          ) : (
            <Stepper
              label={t('modifiers.value')}
              value={form.value}
              min={-99}
              max={99}
              onChange={(value) => setForm((f) => ({ ...f, value }))}
            />
          )}
          <LabeledInput
            label={t('modifiers.name')}
            placeholder={t('modifiers.namePlaceholder')}
            value={form.label}
            onChangeText={(label) => setForm((f) => ({ ...f, label }))}
          />
          <Button label={t('modifiers.addButton')} disabled={!valid.success} onPress={add} />
        </View>
      </Screen>
    </>
  );
}

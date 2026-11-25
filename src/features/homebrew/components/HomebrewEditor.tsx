import { SectionHeader } from '@/components/ui/SectionHeader';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { validateHomebrew, type HomebrewInput } from '@/domain/homebrew';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useT } from '@/i18n';

import {
  formToInput,
  type FeatureForm,
  type HomebrewForm,
  type ItemForm,
  type MonsterForm,
  type SpellForm,
} from '../forms';
import { ModifiersEditor } from './ModifiersEditor';

interface Props {
  initial: HomebrewForm;
  /** False while a new entry is being written (no delete button). */
  existing: boolean;
  saving: boolean;
  error?: string | null;
  onSave: (input: HomebrewInput) => void;
  onDelete: () => void;
}

const digits = (v: string) => v.replace(/[^0-9]/g, '');
const decimal = (v: string) => v.replace(/[^0-9.]/g, '');

export function HomebrewEditor({ initial, existing, saving, error, onSave, onDelete }: Props) {
  const t = useT();
  const [form, setForm] = useState<HomebrewForm>(initial);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const input = formToInput(form);
  const check = validateHomebrew(input);

  // The kind is fixed for an editor, so the patch always fits the current form.
  const patch = (changes: Partial<HomebrewForm>) =>
    setForm((f) => ({ ...f, ...changes }) as HomebrewForm);

  const text = (
    label: string,
    key: string,
    opts: { multiline?: boolean; filter?: (v: string) => string } = {},
  ) => (
    <LabeledInput
      label={label}
      multiline={opts.multiline}
      value={String((form as unknown as Record<string, unknown>)[key] ?? '')}
      onChangeText={(v) =>
        patch({ [key]: opts.filter ? opts.filter(v) : v } as Partial<HomebrewForm>)
      }
    />
  );
  const flag = (label: string, key: string) => (
    <Chip
      label={label}
      selected={Boolean((form as unknown as Record<string, unknown>)[key])}
      onPress={() =>
        patch({
          [key]: !(form as unknown as Record<string, unknown>)[key],
        } as Partial<HomebrewForm>)
      }
    />
  );
  const choice = <T extends string>(key: string, values: readonly T[], current: T) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {values.map((v) => (
        <Chip
          key={v}
          label={v}
          selected={current === v}
          onPress={() => patch({ [key]: v } as Partial<HomebrewForm>)}
        />
      ))}
    </View>
  );

  const heading = (key: string) => <SectionHeader>{t(key)}</SectionHeader>;

  return (
    <View style={{ gap: 12 }}>
      {text(t('homebrew.name'), 'name')}

      {form.kind === 'item' ? renderItem(form) : null}
      {form.kind === 'spell' ? renderSpell(form) : null}
      {form.kind === 'feature' ? renderFeature(form) : null}
      {form.kind === 'monster' ? renderMonster(form) : null}
      {form.kind === 'condition' ? text(t('homebrew.desc'), 'desc', { multiline: true }) : null}

      {!check.ok ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
          {check.message}
        </Text>
      ) : null}
      {error ? <Text tone="danger">{error}</Text> : null}
      <Button
        label={t('homebrew.save')}
        disabled={!check.ok || saving}
        onPress={() => onSave(input)}
      />
      {existing ? (
        <Button
          label={confirmDelete ? t('homebrew.confirmDelete') : t('homebrew.delete')}
          variant={confirmDelete ? 'danger' : 'secondary'}
          onPress={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
        />
      ) : null}
    </View>
  );

  function renderItem(f: ItemForm) {
    return (
      <>
        {text(t('homebrew.desc'), 'desc', { multiline: true })}
        {text(t('homebrew.category'), 'category')}
        {text(t('homebrew.weight'), 'weight', { filter: decimal })}
        {text(t('homebrew.costGp'), 'costGp', { filter: decimal })}

        {heading('homebrew.armorHeading')}
        {flag(t('homebrew.isArmor'), 'armorOn')}
        {f.armorOn ? (
          <>
            {choice(
              'armorCategory',
              ['Light', 'Medium', 'Heavy', 'Shield'] as const,
              f.armorCategory,
            )}
            {text(t('homebrew.armorBase'), 'armorBase', { filter: digits })}
            {f.armorCategory === 'Shield' ? null : flag(t('homebrew.addDex'), 'armorDex')}
            {f.armorCategory === 'Shield'
              ? null
              : text(t('homebrew.maxDex'), 'armorMax', { filter: digits })}
            {text(t('homebrew.strMin'), 'armorStr', { filter: digits })}
            {flag(t('homebrew.stealthDisadvantage'), 'armorStealth')}
          </>
        ) : null}

        {heading('homebrew.weaponHeading')}
        {flag(t('homebrew.isWeapon'), 'weaponOn')}
        {f.weaponOn ? (
          <>
            {choice('weaponCategory', ['Simple', 'Martial'] as const, f.weaponCategory)}
            {flag(t('homebrew.melee'), 'melee')}
            {text(t('homebrew.damageDice'), 'damageDice')}
            {text(t('homebrew.damageType'), 'damageType')}
            {text(t('homebrew.twoHanded'), 'twoHandedDice')}
            {text(t('homebrew.properties'), 'properties')}
          </>
        ) : null}

        {heading('homebrew.magicHeading')}
        {flag(t('homebrew.isMagic'), 'magicOn')}
        {f.magicOn ? (
          <>
            {text(t('homebrew.rarity'), 'rarity')}
            {flag(t('homebrew.attunement'), 'attune')}
          </>
        ) : null}

        <ModifiersEditor modifiers={f.modifiers} onChange={(modifiers) => patch({ modifiers })} />
      </>
    );
  }

  function renderSpell(f: SpellForm) {
    const toggleComponent = (c: string) =>
      patch({
        components: f.components.includes(c)
          ? f.components.filter((x) => x !== c)
          : [...f.components, c],
      });
    return (
      <>
        {text(t('homebrew.level'), 'level', { filter: digits })}
        {text(t('homebrew.school'), 'school')}
        {text(t('homebrew.castingTime'), 'castingTime')}
        {text(t('homebrew.range'), 'range')}
        {text(t('homebrew.duration'), 'duration')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {flag(t('spells.concentration'), 'concentration')}
          {flag(t('spells.ritual'), 'ritual')}
          {(['V', 'S', 'M'] as const).map((c) => (
            <Chip
              key={c}
              label={c}
              accessibilityLabel={t('homebrew.component', { c })}
              selected={f.components.includes(c)}
              onPress={() => toggleComponent(c)}
            />
          ))}
        </View>
        {f.components.includes('M') ? text(t('homebrew.material'), 'material') : null}
        {text(t('homebrew.desc'), 'desc', { multiline: true })}
        {text(t('homebrew.higherLevel'), 'higherLevel', { multiline: true })}
        {text(t('homebrew.damageDice'), 'damageDice')}
        {text(t('homebrew.damageType'), 'damageType')}
        {text(t('homebrew.classes'), 'classes')}
      </>
    );
  }

  function renderFeature(f: FeatureForm) {
    return (
      <>
        {text(t('homebrew.desc'), 'desc', { multiline: true })}
        <ModifiersEditor modifiers={f.modifiers} onChange={(modifiers) => patch({ modifiers })} />
        {heading('homebrew.resourceHeading')}
        {flag(t('homebrew.hasResource'), 'resourceOn')}
        {f.resourceOn ? (
          <>
            {text(t('homebrew.resourceName'), 'resourceName')}
            {text(t('homebrew.resourceMax'), 'resourceMax', { filter: digits })}
            {choice('resourceReset', ['short', 'long'] as const, f.resourceReset)}
          </>
        ) : null}
      </>
    );
  }

  function renderMonster(f: MonsterForm) {
    return (
      <>
        {text(t('homebrew.desc'), 'desc', { multiline: true })}
        {text(t('homebrew.size'), 'size')}
        {text(t('homebrew.type'), 'type')}
        {text(t('homebrew.alignment'), 'alignment')}
        {text(t('homebrew.cr'), 'cr', { filter: decimal })}
        {text(t('homebrew.ac'), 'ac', { filter: digits })}
        {text(t('homebrew.hp'), 'hp', { filter: digits })}
        {text(t('homebrew.hpDice'), 'hpDice')}
        {text(t('homebrew.speed'), 'speed')}
        {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).map((a) => (
          <View key={a}>{text(a.toUpperCase(), a, { filter: digits })}</View>
        ))}
        {heading('homebrew.actionsHeading')}
        {f.actions.map((a, i) => (
          <View key={i} style={{ gap: 8 }}>
            <LabeledInput
              label={t('homebrew.actionName', { n: i + 1 })}
              value={a.name}
              onChangeText={(name) =>
                patch({ actions: f.actions.map((x, j) => (j === i ? { ...x, name } : x)) })
              }
            />
            <LabeledInput
              label={t('homebrew.actionDesc', { n: i + 1 })}
              multiline
              value={a.desc}
              onChangeText={(desc) =>
                patch({ actions: f.actions.map((x, j) => (j === i ? { ...x, desc } : x)) })
              }
            />
            <Button
              label={t('homebrew.removeAction')}
              accessibilityLabel={t('homebrew.removeActionN', { n: i + 1 })}
              variant="secondary"
              onPress={() => patch({ actions: f.actions.filter((_, j) => j !== i) })}
            />
          </View>
        ))}
        <Button
          label={t('homebrew.addAction')}
          variant="secondary"
          onPress={() => patch({ actions: [...f.actions, { name: '', desc: '' }] })}
        />
      </>
    );
  }
}

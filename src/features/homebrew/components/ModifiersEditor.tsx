import { SectionHeader } from '@/components/ui/SectionHeader';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useT } from '@/i18n';

import type { ModifierForm } from '../forms';

const QUICK_TARGETS = [
  'ac',
  'attack',
  'damage',
  'speed',
  'initiative',
  'save:all',
  'spell_dc',
  'hp_max',
];

interface Props {
  modifiers: ModifierForm[];
  onChange: (modifiers: ModifierForm[]) => void;
}

/** Bonuses that apply while the item is equipped (or the feature is active). */
export function ModifiersEditor({ modifiers, onChange }: Props) {
  const t = useT();
  const set = (i: number, patch: Partial<ModifierForm>) =>
    onChange(modifiers.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  return (
    <View style={{ gap: 12 }}>
      <SectionHeader>{t('homebrew.modifiers')}</SectionHeader>
      <Text variant="label" tone="muted">
        {t('homebrew.modifiersHint')}
      </Text>
      {modifiers.map((m, i) => (
        <View key={i} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {QUICK_TARGETS.map((target) => (
              <Chip
                key={target}
                label={target}
                accessibilityLabel={t('homebrew.targetChip', { target, n: i + 1 })}
                selected={m.target === target}
                onPress={() => set(i, { target })}
              />
            ))}
          </View>
          <LabeledInput
            label={t('homebrew.modTarget', { n: i + 1 })}
            value={m.target}
            onChangeText={(target) => set(i, { target })}
            autoCapitalize="none"
          />
          <LabeledInput
            label={t('homebrew.modValue', { n: i + 1 })}
            value={m.value}
            onChangeText={(value) => set(i, { value: value.replace(/[^0-9-]/g, '') })}
          />
          <Button
            label={t('homebrew.removeModifier')}
            accessibilityLabel={t('homebrew.removeModifierN', { n: i + 1 })}
            variant="secondary"
            onPress={() => onChange(modifiers.filter((_, j) => j !== i))}
          />
        </View>
      ))}
      <Button
        label={t('homebrew.addModifier')}
        variant="secondary"
        onPress={() => onChange([...modifiers, { target: 'ac', value: '1', label: '' }])}
      />
    </View>
  );
}

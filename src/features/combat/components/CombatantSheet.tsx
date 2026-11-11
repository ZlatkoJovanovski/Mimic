import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import type { Combatant, HpChange } from '@/db/user/repos/encounters';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useT } from '@/i18n';
import { haptic } from '@/lib/haptics';

interface Props {
  combatant: Combatant;
  conditions: { index: string; name: string }[];
  onClose: () => void;
  onHp: (change: HpChange) => void;
  onInitiative: (value: number | null) => void;
  onConditions: (refs: string[]) => void;
  onRemove: () => void;
}

const digits = (v: string) => v.replace(/[^0-9]/g, '');

/** Hit points, initiative, conditions and removal for one combatant. */
export function CombatantSheet({
  combatant: c,
  conditions,
  onClose,
  onHp,
  onInitiative,
  onConditions,
  onRemove,
}: Props) {
  const t = useT();
  const [amount, setAmount] = useState('');
  const [initiative, setInitiative] = useState(c.initiative === null ? '' : String(c.initiative));
  const n = Number(amount) || 0;
  const apply = (change: HpChange) => {
    haptic.impact();
    onHp(change);
    setAmount('');
  };

  return (
    <Sheet visible title={c.name} onClose={onClose}>
      <ScrollView>
        <View style={{ gap: 12 }}>
          <Text accessibilityLiveRegion="polite">
            {t('encounter.hp', { current: c.hpCurrent, max: c.hpMax })}
            {c.hpTemp > 0 ? ` (+${c.hpTemp} ${t('encounter.tempShort')})` : ''}
          </Text>
          <LabeledInput
            label={t('encounter.amount')}
            value={amount}
            onChangeText={(v) => setAmount(digits(v))}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button
              label={t('encounter.damage')}
              variant="danger"
              disabled={n === 0}
              onPress={() => apply({ type: 'damage', amount: n })}
            />
            <Button
              label={t('encounter.heal')}
              disabled={n === 0}
              onPress={() => apply({ type: 'heal', amount: n })}
            />
            <Button
              label={t('encounter.tempHp')}
              variant="secondary"
              disabled={n === 0}
              onPress={() => apply({ type: 'temp', amount: n })}
            />
          </View>

          <LabeledInput
            label={t('encounter.initiative')}
            value={initiative}
            onChangeText={(v) => setInitiative(v.replace(/[^0-9-]/g, ''))}
          />
          <Button
            label={t('encounter.saveInitiative')}
            variant="secondary"
            onPress={() => {
              const v = initiative.trim() === '' ? null : Number(initiative);
              onInitiative(v !== null && Number.isFinite(v) ? v : null);
            }}
          />

          <Text variant="label" tone="muted">
            {t('encounter.conditions')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {conditions.map((cond) => {
              const ref = `srd:${cond.index}`;
              const on = c.conditions.includes(ref);
              return (
                <Chip
                  key={ref}
                  label={cond.name}
                  selected={on}
                  onPress={() =>
                    onConditions(
                      on ? c.conditions.filter((x) => x !== ref) : [...c.conditions, ref],
                    )
                  }
                />
              );
            })}
          </View>

          <Button label={t('encounter.remove')} variant="secondary" onPress={onRemove} />
          <Button label={t('encounter.close')} onPress={onClose} />
        </View>
      </ScrollView>
    </Sheet>
  );
}

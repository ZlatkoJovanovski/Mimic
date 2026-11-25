import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import {
  needsConcentrationReplace,
  validSlots,
  type SlotChoice,
  type SlotState,
} from '@/rules/spells/casting';

import type { SpellListEntry } from '../spellcasting-data';

interface Props {
  spell: SpellListEntry | null;
  state: SlotState;
  /** The spell reference of the spell currently concentrated on. */
  concentrationRef: string | null;
  concentrationName: string | null;
  /** Armor without proficiency: nothing can be cast. */
  blocked?: boolean;
  onClose: () => void;
  onConfirm: (slot: SlotChoice | null, asRitual: boolean) => void;
}

const label = (s: SlotChoice, t: ReturnType<typeof useT>) =>
  s.kind === 'pact' ? t('spells.pact', { level: s.level }) : t('spells.levelN', { level: s.level });

/** Choose the slot to cast with (the spell's level or higher), or cast a ritual without one. */
export function CastSheet({
  spell,
  state,
  concentrationRef,
  concentrationName,
  blocked = false,
  onClose,
  onConfirm,
}: Props) {
  const t = useT();
  const [pick, setPick] = useState<string | null>(null);
  if (!spell) return null;

  const slots = validSlots(state, spell.level);
  const key = (s: SlotChoice) => `${s.kind}:${s.level}`;
  const chosen = slots.find((s) => key(s) === pick) ?? slots[0] ?? null;
  const replaces = needsConcentrationReplace(concentrationRef, {
    concentration: spell.concentration,
    ref: spell.spellRef,
  });
  const done = (slot: SlotChoice | null, ritual: boolean) => {
    setPick(null);
    onConfirm(slot, ritual);
  };

  return (
    <Sheet visible title={t('spells.castTitle', { name: spell.name })} onClose={onClose}>
      <View style={{ gap: 12 }}>
        {blocked ? (
          <Text tone="danger" accessibilityRole="alert">
            {t('spells.armorBlocked')}
          </Text>
        ) : null}
        {replaces && !blocked ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {t('spells.replaceConcentration', { name: concentrationName ?? '' })}
          </Text>
        ) : null}
        {blocked ? null : slots.length > 0 ? (
          <>
            <Text variant="label" tone="muted">
              {t('spells.chooseSlot')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {slots.map((s) => (
                <Chip
                  key={key(s)}
                  label={label(s, t)}
                  selected={chosen !== null && key(chosen) === key(s)}
                  onPress={() => setPick(key(s))}
                />
              ))}
            </View>
            <Button
              label={t('spells.cast')}
              accessibilityLabel={t('spells.castWith', { name: spell.name })}
              onPress={() => done(chosen, false)}
            />
          </>
        ) : (
          <Text tone="danger">{t('spells.noSlots')}</Text>
        )}
        {spell.ritual && !blocked ? (
          <Button
            label={t('spells.castRitual')}
            variant="secondary"
            onPress={() => done(null, true)}
          />
        ) : null}
        <Button label={t('spells.cancel')} variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
}

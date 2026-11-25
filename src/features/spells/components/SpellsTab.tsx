import { SectionHeader } from '@/components/ui/SectionHeader';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { formatModifier } from '@/features/compendium/format';
import { useT } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { refLabel } from '@/lib/ref-label';
import { canCast, type SlotChoice } from '@/rules/spells/casting';
import { canPrepareMore } from '@/rules/spells/prepared';

import { useSpellActions } from '../hooks/use-spellcasting';
import type { SpellListEntry, SpellcastingData } from '../spellcasting-data';
import { CastSheet } from './CastSheet';
import { ConcentrationBanner } from './ConcentrationBanner';
import { SlotTracker } from './SlotTracker';
import { SpellRow } from './SpellRow';

interface Props {
  characterId: string;
  data: SpellcastingData;
  /** Constitution save DC after the latest damage taken while concentrating. */
  concentrationDC: number | null;
  /** Wearing armor without proficiency: spells cannot be cast. */
  castingBlocked?: boolean;
  onRollConcentrationSave: () => void;
  onConcentrationEnded: () => void;
}

const classIndexOf = (ref: string) => ref.replace(/^srd:/, '');

export function SpellsTab({
  characterId,
  data,
  concentrationDC,
  castingBlocked,
  onRollConcentrationSave,
  onConcentrationEnded,
}: Props) {
  const t = useT();
  const router = useRouter();
  const actions = useSpellActions(characterId);
  const [casting, setCasting] = useState<SpellListEntry | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const concName =
    data.spells.find((s) => s.spellRef === data.concentrationRef)?.name ??
    (data.concentrationRef ? refLabel(data.concentrationRef) : null);
  const hasSlots = data.slotState.total.some((n) => n > 0) || data.slotState.pact !== null;

  const casterOf = (s: SpellListEntry) =>
    data.casters.find((c) => c.classIndex === classIndexOf(s.classRef));
  const prepares = (s: SpellListEntry) => {
    const style = casterOf(s)?.style;
    return style === 'prepared' || style === 'spellbook';
  };
  const castable = (s: SpellListEntry) =>
    s.level === 0 || !prepares(s) || s.prepared || s.alwaysPrepared;

  const togglePrepared = (s: SpellListEntry, prepared: boolean) => {
    const caster = casterOf(s);
    if (prepared && caster) {
      const mine = data.spells.filter(
        (x) => x.classRef === s.classRef && x.level > 0 && x.prepared,
      );
      const always = mine.filter((x) => x.alwaysPrepared).length;
      if (
        !canPrepareMore({
          limit: caster.preparedLimit,
          prepared: mine.length,
          alwaysPrepared: always,
        })
      ) {
        setStatus(t('spells.limitReached', { count: caster.preparedLimit ?? 0 }));
        return;
      }
    }
    setStatus(null);
    actions.prepare.mutate({ id: s.id, prepared });
  };

  const confirmCast = (spell: SpellListEntry, slot: SlotChoice | null, asRitual: boolean) => {
    const used = slot
      ? slot.kind === 'pact'
        ? (data.slotState.pact?.used ?? 0)
        : (data.slotState.used[slot.level - 1] ?? 0)
      : 0;
    actions.cast.mutate({
      input: {
        spellRef: spell.spellRef,
        spellName: spell.name,
        spellLevel: spell.level,
        slot,
        concentration: spell.concentration,
        ritual: asRitual,
      },
      currentUsed: used,
    });
    haptic.success();
    setCasting(null);
    setStatus(
      slot
        ? t('spells.castUsing', { name: spell.name, level: slot.level })
        : t('spells.castFree', { name: spell.name }),
    );
  };

  const startCast = (s: SpellListEntry) => {
    // A plain cantrip needs no choices.
    if (s.level === 0 && !s.concentration && !castingBlocked) {
      confirmCast(s, canCast(data.slotState, s).slot, false);
    } else setCasting(s);
  };

  const levels = [...new Set(data.spells.map((s) => s.level))];

  return (
    <View style={{ gap: 16 }}>
      {data.casters.map((c) => (
        <Card key={c.classIndex}>
          <Text variant="title">{c.name}</Text>
          <Text>
            {t('spells.saveDc', { dc: c.dc })} ·{' '}
            {t('spells.attackBonus', { bonus: formatModifier(c.attack) })}
          </Text>
          {c.preparedLimit !== null ? (
            <Text variant="label" tone="muted">
              {t('spells.preparedCount', {
                count: data.spells.filter(
                  (s) =>
                    classIndexOf(s.classRef) === c.classIndex &&
                    s.level > 0 &&
                    s.prepared &&
                    !s.alwaysPrepared,
                ).length,
                limit: c.preparedLimit,
              })}
            </Text>
          ) : null}
          {c.cantripsKnown ? (
            <Text variant="label" tone="muted">
              {t('spells.cantripsKnown', {
                count: data.spells.filter(
                  (s) => classIndexOf(s.classRef) === c.classIndex && s.level === 0,
                ).length,
                limit: c.cantripsKnown,
              })}
            </Text>
          ) : null}
          {c.style === 'known' && c.spellsKnown ? (
            <Text variant="label" tone="muted">
              {t('spells.spellsKnown', {
                count: data.spells.filter(
                  (s) => classIndexOf(s.classRef) === c.classIndex && s.level > 0,
                ).length,
                limit: c.spellsKnown,
              })}
            </Text>
          ) : null}
        </Card>
      ))}

      {hasSlots ? (
        <View>
          <SectionHeader>{t('spells.slots')}</SectionHeader>
          <SlotTracker
            state={data.slotState}
            onChange={(slot, used) => actions.slotUsed.mutate({ slot, used })}
          />
        </View>
      ) : null}

      {data.concentrationRef ? (
        <ConcentrationBanner
          spellName={concName ?? ''}
          saveDC={concentrationDC}
          onRollSave={onRollConcentrationSave}
          onEnd={() => {
            actions.endConcentration.mutate();
            onConcentrationEnded();
          }}
        />
      ) : null}

      {status ? (
        <Text variant="label" tone="muted" accessibilityLiveRegion="polite">
          {status}
        </Text>
      ) : null}

      {data.casters.length > 0 ? (
        <Button
          label={t('spells.add')}
          variant="secondary"
          onPress={() => router.push(`/characters/${characterId}/spells/add` as Href)}
        />
      ) : (
        <Text tone="muted">{t('spells.noCaster')}</Text>
      )}

      {levels.map((level) => (
        <View key={level} style={{ gap: 8 }}>
          <SectionHeader>
            {level === 0 ? t('spells.cantrips') : t('spells.levelN', { level })}
          </SectionHeader>
          {data.spells
            .filter((s) => s.level === level)
            .map((s) => (
              <SpellRow
                key={s.id}
                spell={s}
                prepares={prepares(s)}
                canCast={castable(s)}
                onCast={() => startCast(s)}
                onPrepare={(p) => togglePrepared(s, p)}
                onRemove={() => actions.remove.mutate(s.id)}
                onOpen={() =>
                  router.push(
                    (s.homebrew
                      ? `/more/homebrew/spell/${s.spellRef.slice(3)}`
                      : `/compendium/spells/${classIndexOf(s.spellRef)}`) as Href,
                  )
                }
              />
            ))}
        </View>
      ))}

      <CastSheet
        spell={casting}
        state={data.slotState}
        concentrationRef={data.concentrationRef}
        concentrationName={concName}
        blocked={castingBlocked}
        onClose={() => setCasting(null)}
        onConfirm={(slot, ritual) => casting && confirmCast(casting, slot, ritual)}
      />
    </View>
  );
}

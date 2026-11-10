import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { ABILITY_KEYS, type AbilityKey } from '@/domain/enums';
import { previewScores } from '@/features/creation/ability-preview';
import { WizardStep } from '@/features/creation/components/WizardStep';
import type { AbilityMethod } from '@/features/creation/draft';
import { useClassCreation, useRaceCreation } from '@/features/creation/hooks/use-creation-data';
import { abilitiesStepSchema } from '@/features/creation/schema';
import { nextStep, stepPosition, stepRoute } from '@/features/creation/steps';
import { formatModifier } from '@/features/compendium/format';
import { useT } from '@/i18n';
import {
  assignByPriority,
  canAssign,
  isCompleteAssignment,
  rollAbilityScores,
} from '@/rules/ability-scores';
import {
  canDecrease,
  canIncrease,
  defaultPointBuy,
  POINT_BUY_BUDGET,
  STANDARD_ARRAY,
  validatePointBuy,
} from '@/rules/point-buy';
import { ABILITY_NAMES } from '@/rules/types';
import { useCreationDraft } from '@/stores/creation-draft';

export default function AbilitiesStep() {
  const t = useT();
  const router = useRouter();
  const draft = useCreationDraft((s) => s.draft);
  const patch = useCreationDraft((s) => s.patch);
  const cls = useClassCreation(draft.classRef);
  const race = useRaceCreation(draft.raceRef);
  const classIndex = cls.data?.index ?? '';

  const scores = draft.abilities;
  const preview = previewScores(draft, race.data ?? null);
  const pool: readonly number[] =
    draft.abilityMethod === 'roll' ? draft.rolledPool : STANDARD_ARRAY;
  const spent = validatePointBuy(scores);

  const switchMethod = (method: AbilityMethod) => {
    switch (method) {
      case 'standard-array':
        return patch({
          abilityMethod: method,
          abilities: assignByPriority(STANDARD_ARRAY, classIndex),
        });
      case 'point-buy':
        return patch({ abilityMethod: method, abilities: defaultPointBuy() });
      case 'roll': {
        const rolled = draft.rolledPool.length === 6 ? draft.rolledPool : rollAbilityScores();
        return patch({
          abilityMethod: method,
          rolledPool: rolled,
          abilities: assignByPriority(rolled, classIndex),
        });
      }
      case 'manual':
        return patch({ abilityMethod: method });
    }
  };

  const reroll = () => {
    const rolled = rollAbilityScores();
    patch({ rolledPool: rolled, abilities: assignByPriority(rolled, classIndex) });
  };

  const setScore = (a: AbilityKey, value: number) =>
    patch({ abilities: { ...scores, [a]: value } });

  const result = abilitiesStepSchema.safeParse({
    abilityMethod: draft.abilityMethod,
    abilities: scores,
  });
  let blocked: string | null = null;
  if (!result.success) blocked = result.error.issues[0]?.message ?? null;
  else if (draft.abilityMethod === 'roll' && !isCompleteAssignment(draft.rolledPool, scores)) {
    blocked = t('creation.abilities.assignAll');
  }

  const help = {
    'standard-array': t('creation.abilities.standardArrayHelp'),
    'point-buy': t('creation.abilities.pointBuyHelp'),
    roll: t('creation.abilities.rollHelp'),
    manual: t('creation.abilities.manualHelp'),
  }[draft.abilityMethod];

  const next = nextStep(draft.mode, cls.data ?? null, 'abilities');
  return (
    <WizardStep
      title={t('creation.abilitiesTitle')}
      progress={stepPosition(draft.mode, cls.data ?? null, 'abilities')}
      blockedReason={blocked}
      onNext={() => router.push(stepRoute(next ?? 'review') as Href)}
    >
      <SegmentedControl<AbilityMethod>
        options={[
          { value: 'standard-array', label: t('creation.abilities.standardArray') },
          { value: 'point-buy', label: t('creation.abilities.pointBuy') },
          { value: 'roll', label: t('creation.abilities.roll') },
          { value: 'manual', label: t('creation.abilities.manual') },
        ]}
        value={draft.abilityMethod}
        onChange={switchMethod}
      />
      <Text variant="label" tone="muted">
        {help}
      </Text>

      {draft.abilityMethod === 'point-buy' ? (
        <Text variant="label" accessibilityLiveRegion="polite">
          {t('creation.abilities.pointsLeft', { left: spent.remaining, total: POINT_BUY_BUDGET })}
        </Text>
      ) : null}
      {draft.abilityMethod === 'roll' ? (
        <View style={{ gap: 8 }}>
          <Text variant="label" tone="muted">
            {t('creation.abilities.pool', { values: [...draft.rolledPool].join(', ') })}
          </Text>
          <Button label={t('creation.abilities.reroll')} variant="secondary" onPress={reroll} />
        </View>
      ) : null}

      {ABILITY_KEYS.map((a) => {
        const p = preview[a];
        return (
          <View key={a} style={{ gap: 6 }}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'baseline',
              }}
            >
              <Text>{ABILITY_NAMES[a]}</Text>
              <Text variant="label" tone="muted">
                {p.bonus > 0 ? `${t('creation.abilities.racial', { bonus: p.bonus })} · ` : ''}
                {t('creation.abilities.total', { total: p.total, mod: formatModifier(p.modifier) })}
              </Text>
            </View>

            {draft.abilityMethod === 'standard-array' || draft.abilityMethod === 'roll' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {[...new Set(pool)].map((v) => (
                  <Chip
                    key={v}
                    label={String(v)}
                    selected={scores[a] === v}
                    onPress={() => canAssign(pool, scores, a, v) && setScore(a, v)}
                  />
                ))}
              </View>
            ) : (
              <Stepper
                label={ABILITY_NAMES[a]}
                value={scores[a]}
                min={draft.abilityMethod === 'point-buy' ? 8 : 1}
                max={draft.abilityMethod === 'point-buy' ? 15 : 30}
                onChange={(v) => {
                  if (draft.abilityMethod === 'point-buy') {
                    if (v > scores[a] && !canIncrease(scores[a], spent.remaining)) return;
                    if (v < scores[a] && !canDecrease(scores[a])) return;
                  }
                  setScore(a, v);
                }}
              />
            )}
          </View>
        );
      })}
    </WizardStep>
  );
}

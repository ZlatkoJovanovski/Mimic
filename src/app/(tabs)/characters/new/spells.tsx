import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { AbilityKey } from '@/domain/enums';
import { previewScores } from '@/features/creation/ability-preview';
import { ChoicePicker } from '@/features/creation/components/ChoicePicker';
import { WizardStep } from '@/features/creation/components/WizardStep';
import {
  useClassCreation,
  useClassSpellOptions,
  useRaceCreation,
} from '@/features/creation/hooks/use-creation-data';
import { nextStep, stepPosition, stepRoute } from '@/features/creation/steps';
import { useT } from '@/i18n';
import { level1SpellPicks } from '@/rules/spell-limits';
import { useCreationDraft } from '@/stores/creation-draft';

export default function SpellsStep() {
  const t = useT();
  const router = useRouter();
  const draft = useCreationDraft((s) => s.draft);
  const patch = useCreationDraft((s) => s.patch);
  const cls = useClassCreation(draft.classRef);
  const race = useRaceCreation(draft.raceRef);
  const options = useClassSpellOptions(draft.classRef);

  const ability = (cls.data?.spellcastingAbility ?? 'int') as AbilityKey;
  const mod = previewScores(draft, race.data ?? null)[ability].modifier;
  const picks = cls.data
    ? level1SpellPicks({
        classIndex: cls.data.index,
        cantripsKnown: cls.data.cantripsKnown,
        spellsKnown: cls.data.spellsKnown,
        slots: cls.data.slots,
        abilityMod: mod,
      })
    : { style: null, cantrips: 0, spells: 0 };

  let blocked: string | null = null;
  if (draft.cantrips.length !== picks.cantrips)
    blocked = t('creation.spells.chooseCantrips', { count: picks.cantrips });
  else if (draft.spells.length !== picks.spells)
    blocked = t('creation.spells.chooseSpells', { count: picks.spells });

  const next = nextStep(draft.mode, cls.data ?? null, 'spells');
  return (
    <WizardStep
      title={t('creation.spellsTitle')}
      progress={stepPosition(draft.mode, cls.data ?? null, 'spells')}
      blockedReason={blocked}
      onNext={() => router.push(stepRoute(next ?? 'review') as Href)}
    >
      <Text variant="label" tone="muted">
        {t('creation.spells.intro')}
      </Text>
      {picks.cantrips === 0 && picks.spells === 0 ? <Text>{t('creation.spells.none')}</Text> : null}
      {picks.cantrips > 0 ? (
        <View>
          <ChoicePicker
            choice={{
              id: 'spells:cantrips',
              choose: picks.cantrips,
              options: options.data?.cantrips ?? [],
            }}
            heading={t('creation.spells.cantrips', { count: picks.cantrips })}
            picked={draft.cantrips}
            onChange={(cantrips) => patch({ cantrips })}
          />
        </View>
      ) : null}
      {picks.spells > 0 ? (
        <View>
          <ChoicePicker
            choice={{
              id: 'spells:level1',
              choose: picks.spells,
              options: options.data?.level1 ?? [],
            }}
            heading={t('creation.spells.spells', { count: picks.spells })}
            picked={draft.spells}
            onChange={(spells) => patch({ spells })}
          />
        </View>
      ) : null}
    </WizardStep>
  );
}

import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { Markdown } from '@/components/ui/Markdown';
import { incompleteChoices, omitByPrefix } from '@/features/creation/choices';
import { ChoicePicker } from '@/features/creation/components/ChoicePicker';
import { OptionCard } from '@/features/creation/components/OptionCard';
import { WizardStep } from '@/features/creation/components/WizardStep';
import {
  useRaceCreation,
  useRaceOptions,
  useRaceTraits,
} from '@/features/creation/hooks/use-creation-data';
import { nextStep, stepPosition, stepRoute } from '@/features/creation/steps';
import { useT } from '@/i18n';
import { useCreationDraft } from '@/stores/creation-draft';

export default function RaceStep() {
  const t = useT();
  const router = useRouter();
  const draft = useCreationDraft((s) => s.draft);
  const patch = useCreationDraft((s) => s.patch);
  const setChoice = useCreationDraft((s) => s.setChoice);
  const races = useRaceOptions();
  const race = useRaceCreation(draft.raceRef);
  const traits = useRaceTraits(draft.raceRef);
  const guided = draft.mode === 'guided';

  const prompts = [race.data?.abilityBonusChoice, race.data?.languageChoice].filter(
    (c): c is NonNullable<typeof c> => !!c,
  );
  const needsSubrace = (race.data?.subraces.length ?? 0) > 0 && !draft.subraceRef;

  let blocked: string | null = null;
  if (!draft.raceRef) blocked = t('creation.pickRace');
  else if (race.isPending) blocked = t('creation.pickRace');
  else if (needsSubrace) blocked = t('creation.pickSubrace');
  else if (guided && incompleteChoices(prompts, draft.choices).length > 0)
    blocked = t('creation.finishChoices');

  const next = nextStep(draft.mode, null, 'race');
  return (
    <WizardStep
      title={t('creation.raceTitle')}
      progress={stepPosition(draft.mode, null, 'race')}
      blockedReason={blocked}
      onNext={() => router.push(stepRoute(next ?? 'class') as Href)}
    >
      <View style={{ gap: 8 }}>
        {(races.data ?? []).map((r) => (
          <OptionCard
            key={r.index}
            title={r.name}
            subtitle={r.subtitle}
            selected={draft.raceRef === `srd:${r.index}`}
            onPress={() =>
              patch({
                raceRef: `srd:${r.index}`,
                subraceRef: null,
                choices: omitByPrefix(draft.choices, 'race:'),
              })
            }
          />
        ))}
      </View>

      {race.data && race.data.subraces.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text variant="title" accessibilityRole="header">
            {t('creation.subrace')}
          </Text>
          {race.data.subraces.map((s) => (
            <OptionCard
              key={s.index}
              title={s.name}
              selected={draft.subraceRef === `srd:${s.index}`}
              onPress={() => patch({ subraceRef: `srd:${s.index}` })}
            />
          ))}
        </View>
      ) : null}

      {guided && race.data
        ? prompts.map((c) => (
            <ChoicePicker
              key={c.id}
              choice={c}
              picked={draft.choices[c.id] ?? []}
              onChange={(p) => setChoice(c.id, p)}
            />
          ))
        : null}

      {draft.raceRef && (traits.data?.length ?? 0) > 0 ? (
        <View style={{ gap: 8 }}>
          <Text variant="title" accessibilityRole="header">
            {t('creation.traits')}
          </Text>
          {traits.data!.map((tr) => (
            <View key={tr.name} style={{ gap: 2 }}>
              <Text variant="label">{tr.name}</Text>
              <Markdown>{tr.desc}</Markdown>
            </View>
          ))}
        </View>
      ) : null}
    </WizardStep>
  );
}
